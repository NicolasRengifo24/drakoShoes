from decimal import Decimal

from django.contrib import admin
from django.contrib.auth import get_user_model
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from backend.catalog.models import (
    CombinacionColor,
    EstiloProducto,
    Genero,
    Imagen,
    Marca,
    Producto,
    TipoProducto,
    VarianteTalla,
)

from .helpers import LOCAL_STORAGES, MEDIA_TEMP, imagen_upload

CACHE_PUBLICO = 'public, max-age=0, s-maxage=300, stale-while-revalidate=60'


def _claves(data):
    """Recorre todas las claves de una respuesta JSON/anidada."""
    if isinstance(data, dict):
        for clave, valor in data.items():
            yield clave
            yield from _claves(valor)
    elif isinstance(data, list):
        for valor in data:
            yield from _claves(valor)


@override_settings(MEDIA_ROOT=MEDIA_TEMP, STORAGES=LOCAL_STORAGES)
class CatalogoAPITests(APITestCase):
    def setUp(self):
        self.client = APIClient()
        self.tipo, _ = TipoProducto.objects.get_or_create(
            nombre='Zapatillas', slug='zapatillas'
        )
        self.marca = Marca.objects.create(nombre='Nike', slug='nike')

        self.producto = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla Drako Base',
            marca=self.marca,
            slug='zapatilla-drako-base',
            descripcion='Modelo base de referencia.',
            genero=Genero.UNISEX,
            escala_talla='CO',
            precio_cop=Decimal('85000'),
            activo=True,
        )
        self.combinacion_base = CombinacionColor.objects.create(
            producto=self.producto, nombre='Morado', es_principal=True
        )
        CombinacionColor.objects.create(
            producto=self.producto, nombre='Teal', orden=1
        )
        self.producto_caro = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla Drako Pro',
            marca=self.marca,
            slug='zapatilla-drako-pro',
            descripcion='Referencia más cara.',
            genero=Genero.HOMBRE,
            estilo=EstiloProducto.DEPORTIVO,
            escala_talla='US',
            precio_cop=Decimal('120000'),
        )
        CombinacionColor.objects.create(
            producto=self.producto_caro, nombre='Teal', es_principal=True
        )
        self.producto_mujer = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla Drako Mujer',
            marca=self.marca,
            slug='zapatilla-drako-mujer',
            genero=Genero.MUJER,
            precio_cop=Decimal('90000'),
        )
        CombinacionColor.objects.create(
            producto=self.producto_mujer, nombre='Blanco', es_principal=True
        )

        self.variantebase = VarianteTalla.objects.create(
            producto=self.producto, talla='37'
        )
        VarianteTalla.objects.create(producto=self.producto, talla='40')
        VarianteTalla.objects.create(producto=self.producto_caro, talla='9 US')

        self.img_tercera = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.combinacion_base,
            archivo=imagen_upload('tercera.jpg'),
            texto_alternativo='Tercera',
            orden=3,
        )
        self.img_primera = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.combinacion_base,
            archivo=imagen_upload('primera.jpg'),
            texto_alternativo='Primera',
            orden=1,
        )
        self.img_principal = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.combinacion_base,
            archivo=imagen_upload('principal.jpg'),
            texto_alternativo='Principal',
            orden=2,
            es_principal=True,
        )

    def _assert_cache_publico(self, respuesta):
        self.assertEqual(respuesta['Cache-Control'], CACHE_PUBLICO)
        self.assertTrue(
            respuesta['Content-Type'].startswith('application/json'),
            respuesta['Content-Type'],
        )
        vary = [
            valor.strip() for valor in (respuesta.get('Vary') or '').split(',')
        ]
        self.assertNotIn('Cookie', vary)
        self.assertFalse(respuesta.cookies)

    def test_headers_de_cache_publico_exactos(self):
        rutas = (
            '/api/products/',
            f'/api/products/{self.producto.slug}/',
            '/api/product-types/',
            '/api/product-tallas/',
        )
        for ruta in rutas:
            with self.subTest(ruta=ruta):
                respuesta = self.client.get(ruta)
                self.assertEqual(respuesta.status_code, 200)
                self._assert_cache_publico(respuesta)

    def test_publico_sigue_cacheable_con_force_login(self):
        usuario = get_user_model().objects.create_user(
            username='lector', password='clave-de-prueba'
        )
        self.client.force_login(usuario)
        respuesta = self.client.get('/api/products/')
        self.assertEqual(respuesta.status_code, 200)
        self._assert_cache_publico(respuesta)

    def test_respuestas_no_cacheables_de_la_api_publica(self):
        casos = (
            ('404', self.client.get('/api/products/no-existe/'), 404),
            ('400', self.client.get('/api/products/', {'estilo': 'OTRO'}), 400),
            ('OPTIONS', self.client.options('/api/products/'), 200),
            (
                '405',
                self.client.put(
                    f'/api/products/{self.producto.slug}/', {}, format='json'
                ),
                405,
            ),
        )
        for nombre, respuesta, esperado in casos:
            with self.subTest(caso=nombre):
                self.assertEqual(respuesta.status_code, esperado)
                self.assertEqual(respuesta['Cache-Control'], 'no-store')

    def test_cors_simple_en_publico_con_origen_permitido(self):
        respuesta = self.client.get(
            '/api/products/', HTTP_ORIGIN='https://www.drakoshoes.com'
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta['Access-Control-Allow-Origin'],
            'https://www.drakoshoes.com',
        )
        self.assertEqual(respuesta['Access-Control-Allow-Credentials'], 'true')
        vary = {
            valor.strip().lower()
            for valor in (respuesta.get('Vary') or '').split(',')
            if valor.strip()
        }
        self.assertIn('origin', vary)
        # El Hito 1 sigue vigente: catálogo cacheable y sin Vary: Cookie.
        self.assertEqual(respuesta['Cache-Control'], CACHE_PUBLICO)
        self.assertNotIn('cookie', vary)

    def test_cors_simple_omite_cabecera_con_origen_no_permitido(self):
        respuesta = self.client.get(
            '/api/products/', HTTP_ORIGIN='https://evil.example.com'
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotIn('Access-Control-Allow-Origin', respuesta)
        self.assertNotIn('Access-Control-Allow-Credentials', respuesta)
        vary = {
            valor.strip().lower()
            for valor in (respuesta.get('Vary') or '').split(',')
            if valor.strip()
        }
        self.assertIn('origin', vary)

    def test_cors_preflight_options_en_publico(self):
        respuesta = self.client.options(
            '/api/products/',
            HTTP_ORIGIN='https://www.drakoshoes.com',
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='GET',
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS='content-type,x-csrftoken',
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta['Access-Control-Allow-Origin'],
            'https://www.drakoshoes.com',
        )
        self.assertEqual(respuesta['Access-Control-Allow-Credentials'], 'true')
        self.assertIn('GET', respuesta['Access-Control-Allow-Methods'])
        permitidos = {
            valor.strip().lower()
            for valor in (respuesta['Access-Control-Allow-Headers'] or '').split(',')
            if valor.strip()
        }
        self.assertIn('content-type', permitidos)
        self.assertIn('x-csrftoken', permitidos)
        # El cortocircuito de CORS no altera la política no-store del Hito 1.
        self.assertEqual(respuesta['Cache-Control'], 'no-store')

    def test_browsable_html_no_cacheable_y_json_cacheable(self):
        html = self.client.get('/api/products/', HTTP_ACCEPT='text/html')
        self.assertEqual(html.status_code, 200)
        self.assertIn('text/html', html['Content-Type'])
        self.assertEqual(html['Cache-Control'], 'no-store')

        datos = self.client.get(
            '/api/products/', HTTP_ACCEPT='application/json'
        )
        self.assertEqual(datos.status_code, 200)
        self._assert_cache_publico(datos)

    def test_tallas_disponibles_publico_anonimo(self):
        respuesta = self.client.get('/api/product-tallas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertIn('tallas', respuesta.data)
        self.assertIsInstance(respuesta.data['tallas'], list)
        self.assertEqual(
            set(respuesta.data['tallas']), {'37', '40', '9 US'}
        )

    def test_tallas_disponibles_excluye_inactivas_y_productos_inactivos(self):
        VarianteTalla.objects.create(
            producto=self.producto, talla='41', activo=False
        )
        inactivo = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla inactiva',
            marca=self.marca,
            slug='zapatilla-inactiva',
            genero=Genero.UNISEX,
            precio_cop=Decimal('85000'),
            activo=False,
        )
        VarianteTalla.objects.create(
            producto=inactivo, talla='42', activo=True
        )

        respuesta = self.client.get('/api/product-tallas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotIn('41', respuesta.data['tallas'])
        self.assertNotIn('42', respuesta.data['tallas'])
        self.assertEqual(
            set(respuesta.data['tallas']), {'37', '40', '9 US'}
        )

    def test_tallas_disponibles_normaliza_espacios_y_deduplica_con_existente(self):
        VarianteTalla.objects.create(producto=self.producto, talla=' 9  US ')
        VarianteTalla.objects.create(producto=self.producto, talla=' 41 ')

        respuesta = self.client.get('/api/product-tallas/')
        self.assertEqual(respuesta.status_code, 200)
        tallas = respuesta.data['tallas']
        self.assertEqual(
            sorted(tallas), sorted(['37', '40', '9 US', '41'])
        )
        self.assertEqual(
            [talla for talla in tallas if talla.casefold() == '9 us'],
            ['9 US'],
        )

    def test_tallas_disponibles_omite_talla_vacia(self):
        VarianteTalla.objects.create(producto=self.producto, talla='   ')

        respuesta = self.client.get('/api/product-tallas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertNotIn('', respuesta.data['tallas'])
        self.assertEqual(
            set(respuesta.data['tallas']), {'37', '40', '9 US'}
        )

    def test_tallas_disponibles_catalogo_vacio(self):
        VarianteTalla.objects.all().delete()

        respuesta = self.client.get('/api/product-tallas/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data, {'tallas': []})

    def test_tallas_disponibles_deduplica_case_insensitive(self):
        otro = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla duplicada',
            marca=self.marca,
            slug='zapatilla-duplicada',
            genero=Genero.UNISEX,
            precio_cop=Decimal('85000'),
        )
        VarianteTalla.objects.create(producto=otro, talla='37')
        VarianteTalla.objects.create(producto=otro, talla='M')
        VarianteTalla.objects.create(producto=self.producto_caro, talla='m')

        respuesta = self.client.get('/api/product-tallas/')
        tallas = respuesta.data['tallas']
        self.assertEqual(tallas.count('37'), 1)
        coincidencias = [t for t in tallas if t.casefold() == 'm']
        self.assertEqual(len(coincidencias), 1)
        self.assertIn(coincidencias[0], {'M', 'm'})

    def test_filtro_por_genero_incluye_unisex(self):
        respuesta = self.client.get('/api/products/', {'genero': 'Unisex'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto.slug)

        respuesta = self.client.get('/api/products/', {'genero': 'HOMBRE'})
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto_caro.slug)

        respuesta = self.client.get('/api/products/', {'genero': 'mujer'})
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto_mujer.slug)

    def test_filtro_por_talla(self):
        respuesta = self.client.get('/api/products/', {'talla': '37'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto.slug)

        respuesta = self.client.get('/api/products/', {'talla': '9 US'})
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto_caro.slug)

        # Una talla ocultada (activo=False) no hace visible al producto.
        VarianteTalla.objects.create(producto=self.producto, talla='41', activo=False)
        respuesta = self.client.get('/api/products/', {'talla': '41'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 0)

    def test_listado_publica_tallas_activas_y_no_las_inactivas(self):
        VarianteTalla.objects.create(producto=self.producto, talla='39.5', activo=True)
        VarianteTalla.objects.create(producto=self.producto, talla='41', activo=False)

        respuesta = self.client.get('/api/products/')
        self.assertEqual(respuesta.status_code, 200)
        base = next(
            item for item in respuesta.data['results'] if item['slug'] == self.producto.slug
        )
        self.assertIn('tallas', base)
        self.assertEqual(
            [talla['talla'] for talla in base['tallas']], ['37', '39.5', '40']
        )
        self.assertTrue(all(set(talla) == {'id', 'talla'} for talla in base['tallas']))
        self.assertNotIn('41', [talla['talla'] for talla in base['tallas']])

        # El detalle hereda el campo del listado sin duplicarlo.
        detalle = self.client.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(
            [talla['talla'] for talla in detalle.data['tallas']], ['37', '39.5', '40']
        )

    def test_filtro_por_talla_literal_y_ocultarla_la_retira(self):
        literal = VarianteTalla.objects.create(
            producto=self.producto, talla='39.5', activo=True
        )
        respuesta = self.client.get('/api/products/', {'talla': ' 39.5 '})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto.slug)

        literal.activo = False
        literal.save(update_fields=['activo'])
        oculta = self.client.get('/api/products/', {'talla': '39.5'})
        self.assertEqual(oculta.status_code, 200)
        self.assertEqual(oculta.data['count'], 0)
        self.assertTrue(VarianteTalla.objects.filter(pk=literal.pk).exists())

    def test_talla_literal_en_segunda_pagina_esta_en_el_listado(self):
        for indice in range(13):
            extra = Producto.objects.create(
                tipo_producto=self.tipo,
                nombre=f'Zapatilla extra {indice:02d}',
                marca=self.marca,
                slug=f'zapatilla-extra-{indice:02d}',
                genero=Genero.UNISEX,
                precio_cop=Decimal('85000'),
            )
            if indice == 12:
                VarianteTalla.objects.create(producto=extra, talla='39.5', activo=True)

        primera = self.client.get('/api/products/')
        self.assertEqual(primera.data['count'], 16)
        self.assertIsNotNone(primera.data['next'])
        segunda = self.client.get(primera.data['next'])
        self.assertEqual(segunda.status_code, 200)
        self.assertIsNone(segunda.data['next'])
        item = next(
            item for item in segunda.data['results'] if item['slug'] == extra.slug
        )
        self.assertIn('39.5', [talla['talla'] for talla in item['tallas']])

    def test_filtro_por_rango_de_precio(self):
        respuesta = self.client.get(
            '/api/products/', {'min_price': 100000, 'max_price': 130000}
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto_caro.slug)

        respuesta = self.client.get('/api/products/', {'min_price': 85000})
        self.assertEqual(respuesta.data['count'], 3)

    def test_filtro_por_tipo_de_producto(self):
        otro_tipo = TipoProducto.objects.create(nombre='Botas', slug='botas')
        self.producto_caro.tipo_producto = otro_tipo
        self.producto_caro.save(update_fields=['tipo_producto'])

        respuesta = self.client.get('/api/products/', {'tipo': 'botas'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto_caro.slug)

    def test_paginacion_de_12_por_pagina(self):
        for indice in range(13):
            Producto.objects.create(
                tipo_producto=self.tipo,
                nombre=f'Zapatilla extra {indice:02d}',
                marca=self.marca,
                slug=f'zapatilla-extra-{indice:02d}',
                genero=Genero.UNISEX,
                precio_cop=Decimal('85000'),
            )

        respuesta = self.client.get('/api/products/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 16)
        self.assertEqual(len(respuesta.data['results']), 12)
        self.assertIsNotNone(respuesta.data['next'])

        respuesta2 = self.client.get(respuesta.data['next'])
        self.assertEqual(respuesta2.status_code, 200)
        self.assertEqual(len(respuesta2.data['results']), 4)
        self.assertIsNone(respuesta2.data['next'])

    def test_detalle_por_slug(self):
        respuesta = self.client.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(respuesta.status_code, 200)
        datos = respuesta.data
        self.assertEqual(datos['slug'], self.producto.slug)
        self.assertEqual(datos['descripcion'], 'Modelo base de referencia.')
        self.assertEqual(datos['escala_talla'], 'CO')
        self.assertEqual(datos['tipo_producto']['slug'], 'zapatillas')
        self.assertEqual(len(datos['tallas']), 2)
        self.assertEqual(
            [set(talla) for talla in datos['tallas']],
            [{'id', 'talla'}, {'id', 'talla'}],
        )
        self.assertEqual(len(datos['imagenes']), 3)
        self.assertNotIn('stock', list(_claves(datos)))
        self.assertNotIn('disponible', list(_claves(datos)))

    def test_precio_es_por_producto_no_global(self):
        respuesta = self.client.get('/api/products/')
        precios = {
            item['slug']: Decimal(str(item['precio_cop']))
            for item in respuesta.data['results']
        }
        self.assertEqual(precios[self.producto.slug], Decimal('85000'))
        self.assertEqual(precios[self.producto_caro.slug], Decimal('120000'))
        self.assertNotEqual(
            precios[self.producto.slug], precios[self.producto_caro.slug]
        )

        detalle = self.client.get(f'/api/products/{self.producto_caro.slug}/')
        self.assertEqual(Decimal(str(detalle.data['precio_cop'])), Decimal('120000'))

    def test_contrato_publico_sin_stock_ni_disponible_ni_marcas(self):
        respuesta = self.client.get('/api/products/')
        self.assertEqual(respuesta.status_code, 200)
        prohibidas = ('stock', 'disponible', 'marca', 'marca_slug', 'marca_logo')
        for clave in prohibidas:
            self.assertNotIn(clave, list(_claves(respuesta.data)))
        self.assertTrue(
            all('tallas' in item for item in respuesta.data['results'])
        )

        detalle = self.client.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(detalle.status_code, 200)
        for clave in prohibidas:
            self.assertNotIn(clave, list(_claves(detalle.data)))

        # El detalle solo publica tallas activas, sin estado de disponibilidad.
        VarianteTalla.objects.create(producto=self.producto, talla='41', activo=False)
        detalle = self.client.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(
            sorted(talla['talla'] for talla in detalle.data['tallas']),
            ['37', '40'],
        )
        for clave in prohibidas:
            self.assertNotIn(clave, list(_claves(detalle.data)))

    def test_imagenes_ordenadas_y_principal_derivada(self):
        detalle = self.client.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(
            [img['texto_alternativo'] for img in detalle.data['imagenes']],
            ['Primera', 'Principal', 'Tercera'],
        )
        self.assertTrue(
            detalle.data['imagen_principal'].endswith(self.img_principal.archivo.url)
        )
        self.assertEqual(detalle.data['color_nombre'], 'Morado')
        self.assertNotIn('color_secundario', detalle.data)
        self.assertEqual(
            [(c['nombre'], c['es_principal']) for c in detalle.data['combinaciones']],
            [('Morado', True), ('Teal', False)],
        )
        self.assertEqual(
            len(detalle.data['combinaciones'][0]['imagenes']), 3
        )
        self.assertTrue(
            all(
                set(imagen) == {'id', 'url', 'texto_alternativo', 'orden', 'es_principal'}
                for imagen in detalle.data['combinaciones'][0]['imagenes']
            )
        )

        # Sin imagen marcada: se deriva la primera por `orden`.
        otro = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla sin principal',
            marca=self.marca,
            slug='zapatilla-sin-principal',
            genero=Genero.UNISEX,
            precio_cop=Decimal('85000'),
        )
        CombinacionColor.objects.create(
            producto=otro, nombre='Blanco', es_principal=True
        )
        sin_marcar = self.client.get(f'/api/products/{otro.slug}/')
        self.assertIsNone(sin_marcar.data['imagen_principal'])

        imagen = Imagen.objects.create(
            producto=otro,
            archivo=imagen_upload('unica.jpg'),
            texto_alternativo='Única',
            orden=5,
        )
        sin_marcar = self.client.get(f'/api/products/{otro.slug}/')
        self.assertTrue(sin_marcar.data['imagen_principal'].endswith(imagen.archivo.url))

    def test_escritura_anonima_rechazada(self):
        """Con AllowAny, la vista de solo lectura rechaza escrituras con 405."""
        rutas = [
            ('post', '/api/products/'),
            ('patch', f'/api/products/{self.producto.slug}/'),
            ('delete', f'/api/products/{self.producto.slug}/'),
            ('post', '/api/product-types/'),
            ('delete', f'/api/product-types/{self.tipo.slug}/'),
        ]
        for metodo, ruta in rutas:
            with self.subTest(metodo=metodo, ruta=ruta):
                respuesta = getattr(self.client, metodo)(ruta, {}, format='json')
                self.assertEqual(respuesta.status_code, 405)

    def test_catalogo_vacio_sin_seed(self):
        Producto.objects.all().delete()
        TipoProducto.objects.all().delete()

        respuesta = self.client.get('/api/products/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 0)
        self.assertEqual(respuesta.data['results'], [])
        self.assertIsNone(respuesta.data['next'])

        tipos = self.client.get('/api/product-types/')
        self.assertEqual(tipos.data['count'], 0)

    def test_productos_inactivos_no_aparecen(self):
        self.producto.activo = False
        self.producto.save(update_fields=['activo'])

        respuesta = self.client.get('/api/products/')
        slugs = {item['slug'] for item in respuesta.data['results']}
        self.assertNotIn(self.producto.slug, slugs)
        self.assertEqual(respuesta.data['count'], 2)

        detalle = self.client.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(detalle.status_code, 404)

    def test_filtro_por_combinaciones_canonicas_y_etiqueta_libre(self):
        respuesta = self.client.get('/api/products/', {'color': 'Teal'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 2)
        slugs = {item['slug'] for item in respuesta.data['results']}
        self.assertEqual(
            slugs, {self.producto.slug, self.producto_caro.slug}
        )

        respuesta = self.client.get('/api/products/', {'color': 'morado'})
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto.slug)

        CombinacionColor.objects.create(
            producto=self.producto_caro, nombre='Blanco/Azul', orden=2
        )
        libre = self.client.get('/api/products/', {'color': 'blanco/azul'})
        self.assertEqual(libre.status_code, 200)
        self.assertEqual(libre.data['count'], 1)
        self.assertEqual(libre.data['results'][0]['slug'], self.producto_caro.slug)

    def test_filtro_por_estilo_y_parametro_marca_ignorado(self):
        respuesta = self.client.get('/api/products/', {'estilo': 'casual'})
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['count'], 2)
        self.assertEqual(
            {item['slug'] for item in respuesta.data['results']},
            {self.producto.slug, self.producto_mujer.slug},
        )

        respuesta = self.client.get('/api/products/', {'estilo': 'DEPORTIVO'})
        self.assertEqual(respuesta.data['count'], 1)
        self.assertEqual(respuesta.data['results'][0]['slug'], self.producto_caro.slug)

        inválida = self.client.get('/api/products/', {'estilo': 'OTRO'})
        self.assertEqual(inválida.status_code, 400)
        self.assertIn('estilo', inválida.data)

        # El parámetro retirado no filtra: devuelve exactamente el catálogo.
        todas = self.client.get('/api/products/')
        con_marca = self.client.get('/api/products/', {'marca': 'nike'})
        self.assertEqual(con_marca.status_code, 200)
        self.assertEqual(con_marca.data['count'], todas.data['count'])
        self.assertEqual(
            {item['slug'] for item in con_marca.data['results']},
            {item['slug'] for item in todas.data['results']},
        )

    def test_endpoint_publico_de_marcas_retirado(self):
        self.assertEqual(self.client.get('/api/marcas/').status_code, 404)

    def test_contrato_publico_sin_campos_de_marca(self):
        producto = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Zapatilla urbana canela',
            marca=self.marca,  # procedencia interna, nunca expuesta
            slug='zapatilla',
            genero=Genero.UNISEX,
            precio_cop=Decimal('85000'),
        )
        CombinacionColor.objects.create(
            producto=producto, nombre='Canela', es_principal=True
        )
        self.assertEqual(producto.estilo, EstiloProducto.CASUAL)

        listado = self.client.get('/api/products/')
        detalle = self.client.get('/api/products/zapatilla/')
        self.assertEqual(listado.status_code, 200)
        self.assertEqual(detalle.status_code, 200)

        for respuesta in (listado, detalle):
            claves = list(_claves(respuesta.data))
            for prohibida in (
                'marca', 'marca_slug', 'marca_logo', 'color_secundario'
            ):
                self.assertNotIn(prohibida, claves)
            self.assertIn('estilo', claves)
            self.assertIn('combinaciones', claves)
            self.assertNotIn('color_hex', claves)

        item = next(
            item for item in listado.data['results'] if item['slug'] == 'zapatilla'
        )
        self.assertEqual(item['nombre'], 'Zapatilla urbana canela')
        self.assertEqual(item['estilo'], 'CASUAL')
        self.assertEqual(item['color_nombre'], 'Canela')
        self.assertEqual(
            [(c['nombre'], c['es_principal']) for c in item['combinaciones']],
            [('Canela', True)],
        )
        self.assertEqual(str(producto), 'Zapatilla urbana canela')

    def test_staff_accede_al_admin_y_modelos_registrados(self):
        for modelo in (
            TipoProducto, Producto, CombinacionColor, VarianteTalla, Imagen, Marca
        ):
            self.assertIn(modelo, admin.site._registry)

        usuario = get_user_model().objects.create_user(
            username='staff', password='clave-de-prueba', is_staff=True
        )
        self.client.force_login(usuario)
        respuesta = self.client.get('/admin/')
        self.assertEqual(respuesta.status_code, 200)
