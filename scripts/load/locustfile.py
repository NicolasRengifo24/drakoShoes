"""Pruebas de carga del catálogo Drako con Locust.

Instalación (solo tooling de desarrollo, no dependencia de la app)::

    .\\venv\\Scripts\\python.exe -m pip install -r scripts\\load\\requirements-load.txt

Ejecución típica contra un servidor local o staging::

    .\\venv\\Scripts\\locust.exe -f scripts\\load\\locustfile.py \\
        --host http://127.0.0.1:8000

Configuración por variables de entorno:
    HOST            URL base (default http://127.0.0.1:8000)
    PUBLIC_WEIGHT   Peso del journey público (default 9)
    ADMIN_WEIGHT    Peso del journey admin (default 1)
    ADMIN_USER      Usuario admin; sin él (o sin ADMIN_PASS) no corre admin
    ADMIN_PASS      Contraseña admin
    THINK_MIN       Espera mínima entre tareas en segundos (default 2)
    THINK_MAX       Espera máxima entre tareas en segundos (default 6)
    MAX_PAGES       Tope de páginas al recorrer el catálogo; 0 = sin tope
    ADMIN_UPLOADS   1 para subir una imagen temporal por tarea admin
    CLEANUP         1 para eliminar por API la fila de la imagen subida; el
                    archivo del storage puede quedar huérfano

No se incluyen credenciales en el código. Los endpoints imitan el front real:
la carga completa de catálogo sigue `next` como `CatalogoPage.tsx` y el admin
usa sesión HttpOnly + CSRF con `X-CSRFToken` leído de la cookie `csrftoken`.
"""

import logging
import os
import random
import struct
import zlib
from urllib.parse import urlparse

from locust import HttpUser, between, events

logger = logging.getLogger(__name__)


def _entero(nombre, defecto):
    valor = os.environ.get(nombre, str(defecto))
    try:
        return int(valor)
    except (TypeError, ValueError) as exc:
        raise RuntimeError(f'{nombre} debe ser un número entero.') from exc


def _decimal(nombre, defecto):
    valor = os.environ.get(nombre, str(defecto))
    try:
        return float(valor)
    except (TypeError, ValueError) as exc:
        raise RuntimeError(f'{nombre} debe ser un número.') from exc


def _booleano(nombre, defecto='0'):
    return os.environ.get(nombre, defecto).strip().lower() in (
        '1', 'true', 'yes', 'on',
    )


HOST = os.environ.get('HOST', 'http://127.0.0.1:8000').rstrip('/')
PUBLIC_WEIGHT = _entero('PUBLIC_WEIGHT', 9)
ADMIN_WEIGHT = _entero('ADMIN_WEIGHT', 1)
ADMIN_USER = os.environ.get('ADMIN_USER', '').strip()
ADMIN_PASS = os.environ.get('ADMIN_PASS', '')
THINK_MIN = _decimal('THINK_MIN', 2)
THINK_MAX = max(_decimal('THINK_MAX', 6), THINK_MIN)
MAX_PAGES = _entero('MAX_PAGES', 0)
ADMIN_UPLOADS = _booleano('ADMIN_UPLOADS')
CLEANUP = _booleano('CLEANUP')


def _png_1x1():
    """Genera un PNG 1x1 RGB válido con stdlib (struct + zlib).

    Evita depender de Pillow en el tooling de carga y garantiza bytes
    verificables por Django/Pillow (un base64 fijo podía quedar corrupto).
    """
    def chunk(tipo, datos):
        crc = zlib.crc32(tipo + datos) & 0xffffffff
        return (
            struct.pack('>I', len(datos))
            + tipo
            + datos
            + struct.pack('>I', crc)
        )

    # IHDR: ancho=1, alto=1, 8 bits, color type 2 (RGB), sin interlace.
    ihdr = struct.pack('>IIBBBBB', 1, 1, 8, 2, 0, 0, 0)
    # Una fila: byte de filtro 0 + pixel negro RGB.
    crudo = b'\x00\x00\x00\x00'
    return (
        b'\x89PNG\r\n\x1a\n'
        + chunk(b'IHDR', ihdr)
        + chunk(b'IDAT', zlib.compress(crudo))
        + chunk(b'IEND', b'')
    )


PNG_1X1 = _png_1x1()


def _ruta_relativa(url):
    """Convierte el `next` absoluto de DRF en ruta relativa al mismo host."""
    parsed = urlparse(url)
    ruta = parsed.path or '/'
    if parsed.query:
        ruta = f'{ruta}?{parsed.query}'
    return ruta


@events.test_start.add_listener
def _avisar_admin_sin_credenciales(environment, **kwargs):
    if not (ADMIN_USER and ADMIN_PASS):
        logger.warning(
            'ADMIN_USER/ADMIN_PASS no definidos: el journey admin no se ejecutará.'
        )


class PublicUser(HttpUser):
    """Journey público ponderado: catálogo, filtros, detalle y rebote."""

    host = HOST
    wait_time = between(THINK_MIN, THINK_MAX)
    weight = PUBLIC_WEIGHT

    def on_start(self):
        self.slugs = []
        self.tallas = []
        self.colores = []
        with self.client.get(
            '/api/products/', name='public:on_start', catch_response=True
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')
                return
            try:
                datos = respuesta.json()
            except ValueError:
                respuesta.failure('Respuesta JSON inválida')
                return
            self._cachear_pagina(datos)

    def _cachear_pagina(self, pagina):
        for producto in pagina.get('results', []):
            slug = producto.get('slug')
            if slug:
                self.slugs.append(slug)
            for talla in producto.get('tallas', []):
                valor = talla.get('talla') if isinstance(talla, dict) else talla
                if valor:
                    self.tallas.append(valor)
            for combinacion in producto.get('combinaciones', []):
                nombre = (
                    combinacion.get('nombre')
                    if isinstance(combinacion, dict)
                    else combinacion
                )
                if nombre:
                    self.colores.append(nombre)

    def _recorrer_catalogo(self):
        """Igual que CatalogoPage.tsx: todas las páginas hasta `next = null`."""
        url = '/api/products/'
        vistas = set()
        paginas = 0
        while url and url not in vistas:
            vistas.add(url)
            with self.client.get(
                url, name='public:catálogo', catch_response=True
            ) as respuesta:
                if respuesta.status_code != 200:
                    respuesta.failure(f'Estado {respuesta.status_code}')
                    return
                try:
                    datos = respuesta.json()
                except ValueError:
                    respuesta.failure('Respuesta JSON inválida')
                    return
            paginas += 1
            if MAX_PAGES and paginas >= MAX_PAGES:
                break
            siguiente = datos.get('next')
            url = _ruta_relativa(siguiente) if siguiente else None

    def _primera_pagina(self, nombre):
        with self.client.get(
            '/api/products/', name=nombre, catch_response=True
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')

    def _listado_filtrado(self):
        generos = ['HOMBRE', 'MUJER', 'UNISEX']
        estilos = ['CASUAL', 'DEPORTIVO']
        candidatos = [
            {'genero': random.choice(generos)},
            {'talla': random.choice(self.tallas) if self.tallas else '40'},
            {'color': random.choice(self.colores) if self.colores else 'Negro'},
            {'estilo': random.choice(estilos)},
            {'min_price': '50000', 'max_price': '300000'},
            {
                'genero': 'UNISEX',
                'talla': random.choice(self.tallas) if self.tallas else '38',
                'color': random.choice(self.colores) if self.colores else 'Beige',
                'estilo': 'DEPORTIVO',
                'min_price': '100000',
                'max_price': '400000',
            },
        ]
        with self.client.get(
            '/api/products/',
            params=random.choice(candidatos),
            name='public:filtros',
            catch_response=True,
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')

    def _detalle(self):
        slug = random.choice(self.slugs)
        with self.client.get(
            f'/api/products/{slug}/',
            name='public:detalle',
            catch_response=True,
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')

    def journey_publico(self):
        # Rebote: una parte de las visitas solo carga la primera página.
        if random.random() < 0.15:
            self._primera_pagina('public:rebote')
            return

        self._recorrer_catalogo()

        if random.random() < 0.6:
            self._listado_filtrado()
        if self.slugs and random.random() < 0.6:
            self._detalle()

    # Lista explícita: el journey público es una sola tarea ponderada.
    tasks = [(journey_publico, 1)]


class AdminUser(HttpUser):
    """Journey admin: login con CSRF, me y listados; upload opcional."""

    host = HOST
    wait_time = between(THINK_MIN, THINK_MAX)
    # Si faltan credenciales, Locust elimina la clase con peso 0.
    weight = ADMIN_WEIGHT if (ADMIN_USER and ADMIN_PASS) else 0

    def on_start(self):
        self.autenticado = False
        self.productos = None
        if not (ADMIN_USER and ADMIN_PASS):
            logger.warning('AdminUser sin credenciales: se omite.')
            return
        self._obtener_csrf()
        self._login()

    def _leer_csrf(self):
        return self.client.cookies.get('csrftoken', '') or ''

    def _cabeceras(self):
        cabeceras = {'Referer': self.host}
        token = self._leer_csrf()
        if token:
            cabeceras['X-CSRFToken'] = token
        return cabeceras

    def _obtener_csrf(self):
        with self.client.get(
            '/api/admin/csrf/', name='admin:csrf', catch_response=True
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')

    def _login(self):
        respuesta = self.client.post(
            '/api/admin/login/',
            data={'username': ADMIN_USER, 'password': ADMIN_PASS},
            headers=self._cabeceras(),
            name='admin:login',
        )
        if respuesta.status_code != 200:
            raise RuntimeError(
                'Login admin falló con estado '
                f'{respuesta.status_code}: {respuesta.text[:200]}'
            )
        self.autenticado = True

    def _get_json(self, ruta, nombre):
        with self.client.get(
            ruta, name=nombre, catch_response=True
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')
                return None
            try:
                return respuesta.json()
            except ValueError:
                respuesta.failure('Respuesta JSON inválida')
                return None

    def _get(self, ruta, nombre):
        with self.client.get(
            ruta, name=nombre, catch_response=True
        ) as respuesta:
            if respuesta.status_code != 200:
                respuesta.failure(f'Estado {respuesta.status_code}')

    def _listar_productos(self):
        self.productos = self._get_json(
            '/api/admin/productos/', 'admin:productos'
        )
        return self.productos

    def journey_admin(self):
        if not self.autenticado:
            return
        self._get('/api/admin/me/', 'admin:me')
        self._listar_productos()
        self._get('/api/admin/tipos-producto/', 'admin:tipos-producto')

    def subir_imagen(self):
        if not self.autenticado or not ADMIN_UPLOADS:
            return

        productos = self.productos
        if productos is None:
            productos = self._listar_productos()
        if isinstance(productos, dict):
            productos = productos.get('results', [])
        if not productos:
            logger.warning('No hay productos para subir imagen; se omite.')
            return

        objetivo = next(
            (producto for producto in productos if producto.get('combinaciones')),
            None,
        )
        if objetivo is None:
            logger.warning(
                'Ningún producto tiene combinaciones; se omite la subida.'
            )
            return

        combinacion = objetivo['combinaciones'][0]
        datos = {
            'producto': objetivo['id'],
            'combinacion': combinacion['id'],
            'texto_alternativo': 'Imagen temporal de prueba de carga',
            'es_principal': 'false',
            'orden': '0',
        }
        with self.client.post(
            '/api/admin/imagenes/',
            data=datos,
            files={'archivo': ('locust.png', PNG_1X1, 'image/png')},
            headers=self._cabeceras(),
            name='admin:subir-imagen',
            catch_response=True,
        ) as respuesta:
            if respuesta.status_code != 201:
                respuesta.failure(
                    f'Estado {respuesta.status_code}: {respuesta.text[:200]}'
                )
                return
            try:
                creada = respuesta.json()
            except ValueError:
                respuesta.failure('Respuesta JSON inválida')
                return

        if CLEANUP:
            imagen_id = creada.get('id')
            if imagen_id is None:
                return
            with self.client.delete(
                f'/api/admin/imagenes/{imagen_id}/',
                headers=self._cabeceras(),
                name='admin:limpiar-imagen',
                catch_response=True,
            ) as respuesta:
                if respuesta.status_code not in (200, 204):
                    respuesta.failure(f'Estado {respuesta.status_code}')
                else:
                    logger.info(
                        'CLEANUP: fila de imagen %s eliminada por API; el '
                        'archivo del storage puede quedar huérfano.',
                        imagen_id,
                    )

    tasks = [(journey_admin, 4)]
    if ADMIN_UPLOADS:
        tasks.append((subir_imagen, 1))
