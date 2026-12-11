"""Cabeceras de caché para la API pública y las rutas administrativas.

Se registra justo después de ``SecurityMiddleware`` para que su fase de
respuesta se ejecute al final de la cadena y pueda fijar ``Cache-Control``
incluso en cortocircuitos (CSRF del admin, 404/405, etc.).
"""

PUBLIC_CACHE_CONTROL = (
    'public, max-age=0, s-maxage=300, stale-while-revalidate=60'
)
ADMIN_CACHE_CONTROL = 'no-store, private'
DEFAULT_API_CACHE_CONTROL = 'no-store'

# Rutas públicas con contenido estable que puede cachear un CDN.
_PUBLIC_PREFIXES = ('/api/products/', '/api/product-types/')
_PUBLIC_EXACT = frozenset({'/api/product-tallas/'})

# Todo lo administrativo, tanto la API React como el admin de Django.
_ADMIN_PREFIXES = ('/api/admin/', '/admin/')
_ADMIN_EXACT = frozenset({'/api/admin', '/admin'})


def _es_admin(path):
    return path in _ADMIN_EXACT or path.startswith(_ADMIN_PREFIXES)


def _es_cacheable(path):
    return path in _PUBLIC_EXACT or path.startswith(_PUBLIC_PREFIXES)


def _es_json(response):
    content_type = response.get('Content-Type', '')
    return content_type.split(';', 1)[0].strip().lower() == 'application/json'


def _quitar_vary_cookie(response):
    """El catálogo es idéntico para todos: ``Vary: Cookie`` solo fragmenta caché."""
    vary = response.get('Vary')
    if not vary:
        return
    valores = [valor.strip() for valor in vary.split(',') if valor.strip()]
    restantes = [valor for valor in valores if valor.lower() != 'cookie']
    if restantes:
        response['Vary'] = ', '.join(restantes)
    else:
        del response['Vary']


class CacheHeadersMiddleware:
    def __init__(self, get_response):
        self.get_response = get_response

    def __call__(self, request):
        response = self.get_response(request)
        path = request.path_info

        if _es_admin(path):
            response['Cache-Control'] = ADMIN_CACHE_CONTROL
            return response

        if path == '/api/' or path.startswith('/api/'):
            if (
                request.method in ('GET', 'HEAD')
                and response.status_code == 200
                and _es_cacheable(path)
                and _es_json(response)
            ):
                response['Cache-Control'] = PUBLIC_CACHE_CONTROL
                _quitar_vary_cookie(response)
            else:
                response['Cache-Control'] = DEFAULT_API_CACHE_CONTROL
            return response

        # /static, /media y el resto de rutas quedan intactos.
        return response
