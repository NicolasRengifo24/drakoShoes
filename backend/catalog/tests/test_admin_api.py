"""Pruebas de la API administrativa del panel React (sesión + CSRF)."""

from decimal import Decimal

from django.contrib.auth import get_user_model
from django.core.files.uploadedfile import SimpleUploadedFile
from django.test import override_settings
from rest_framework.test import APIClient, APITestCase

from backend.catalog.models import (
    CombinacionColor,
    Imagen,
    Marca,
    Producto,
    TipoProducto,
    VarianteTalla,
)

from .helpers import LOCAL_STORAGES, MEDIA_TEMP, imagen_upload

RUTAS_ADMIN = [
    '/api/admin/tipos-producto/',
    '/api/admin/productos/',
    '/api/admin/combinaciones/',
    '/api/admin/variantes/',
    '/api/admin/imagenes/',
    '/api/admin/marcas/',
]


def _claves(data):
    if isinstance(data, dict):
        for clave, valor in data.items():
            yield clave
            yield from _claves(valor)
    elif isinstance(data, list):
        for valor in data:
            yield from _claves(valor)


@override_settings(MEDIA_ROOT=MEDIA_TEMP, STORAGES=LOCAL_STORAGES)
class AdminApiTests(APITestCase):
    def setUp(self):
        self.client = APIClient()
        self.staff = get_user_model().objects.create_user(
            username='admin', password='clave-segura-de-prueba', is_staff=True
        )
        self.no_staff = get_user_model().objects.create_user(
            username='visitante', password='clave-segura-de-prueba'
        )
        self.tipo, _ = TipoProducto.objects.get_or_create(
            nombre='Zapatillas', slug='zapatillas'
        )
        self.marca = Marca.objects.create(nombre='Nike', slug='nike')
        self.producto = Producto.objects.create(
            tipo_producto=self.tipo,
            nombre='Drako Base',
            marca=self.marca,
            slug='drako-base',
            genero='UNISEX',
            escala_talla='CO',
            precio_cop=Decimal('85000'),
        )
        self.combinacion = CombinacionColor.objects.create(
            producto=self.producto, nombre='Morado', es_principal=True
        )
        self.otra_combinacion = CombinacionColor.objects.create(
            producto=self.producto, nombre='Teal', orden=1
        )
        self.variante = VarianteTalla.objects.create(
            producto=self.producto, talla='40', activo=True
        )

    def test_anónimo_no_puede_listar_ni_crear(self):
        for ruta in RUTAS_ADMIN:
            with self.subTest(ruta=ruta, metodo='GET'):
                respuesta = self.client.get(ruta)
                self.assertIn(respuesta.status_code, (401, 403))
            with self.subTest(ruta=ruta, metodo='POST'):
                respuesta = self.client.post(ruta, {}, format='json')
                self.assertIn(respuesta.status_code, (401, 403))

    def test_marcas_admin_rechaza_anonimo_y_no_staff(self):
        self.assertEqual(self.client.get('/api/admin/marcas/').status_code, 403)
        self.client.force_login(self.no_staff)
        self.assertEqual(self.client.get('/api/admin/marcas/').status_code, 403)

    def test_usuario_autenticado_no_staff_recibe_403(self):
        self.client.force_login(self.no_staff)
        for ruta in RUTAS_ADMIN:
            with self.subTest(ruta=ruta, metodo='GET'):
                self.assertEqual(self.client.get(ruta).status_code, 403)
            with self.subTest(ruta=ruta, metodo='POST'):
                self.assertEqual(
                    self.client.post(ruta, {}, format='json').status_code, 403
                )

    def test_login_correcto_e_incorrecto(self):
        respuesta = self.client.post(
            '/api/admin/login/',
            {'username': 'admin', 'password': 'clave-segura-de-prueba'},
            format='json',
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.data,
            {'id': self.staff.id, 'username': 'admin', 'is_staff': True},
        )
        self.assertIsNotNone(respuesta.cookies.get('csrftoken'))
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')

        self.client.logout()
        fallida = self.client.post(
            '/api/admin/login/',
            {'username': 'admin', 'password': 'incorrecta'},
            format='json',
        )
        self.assertEqual(fallida.status_code, 401)
        self.assertEqual(fallida['Cache-Control'], 'no-store, private')
        me = self.client.get('/api/admin/me/')
        self.assertEqual(me.status_code, 403)
        self.assertEqual(me['Cache-Control'], 'no-store, private')

    def test_csrf_endpoint_entrega_cookie(self):
        respuesta = self.client.get('/api/admin/csrf/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertIsNotNone(respuesta.cookies.get('csrftoken'))
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')

    def test_me_rechaza_anónimo_y_devuelve_staff(self):
        anonimo = self.client.get('/api/admin/me/')
        self.assertEqual(anonimo.status_code, 403)
        self.assertEqual(anonimo['Cache-Control'], 'no-store, private')

        self.client.force_login(self.staff)
        respuesta = self.client.get('/api/admin/me/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')
        self.assertEqual(
            respuesta.data,
            {'id': self.staff.id, 'username': 'admin', 'is_staff': True},
        )

    def test_rutas_admin_anonimo_y_staff_no_se_cachean(self):
        admin_anonimo = self.client.get('/admin/')
        self.assertIn(admin_anonimo.status_code, (200, 302))
        self.assertEqual(
            admin_anonimo['Cache-Control'], 'no-store, private'
        )

        self.client.force_login(self.staff)
        admin_staff = self.client.get('/admin/')
        self.assertEqual(admin_staff.status_code, 200)
        self.assertEqual(admin_staff['Cache-Control'], 'no-store, private')

    def test_logout_cierra_la_sesion(self):
        self.client.force_login(self.staff)
        self.assertEqual(self.client.get('/api/admin/me/').status_code, 200)
        salida = self.client.post('/api/admin/logout/', {}, format='json')
        self.assertEqual(salida.status_code, 204)
        self.assertEqual(salida['Cache-Control'], 'no-store, private')
        self.assertEqual(self.client.get('/api/admin/me/').status_code, 403)

    def test_crud_tipo_producto(self):
        self.client.force_login(self.staff)
        creado = self.client.post(
            '/api/admin/tipos-producto/',
            {'nombre': 'Botas', 'slug': 'botas'},
            format='json',
        )
        self.assertEqual(creado.status_code, 201)
        self.assertEqual(creado.data['nombre'], 'Botas')

        url = f'/api/admin/tipos-producto/{creado.data["id"]}/'
        editado = self.client.patch(url, {'nombre': 'Botines'}, format='json')
        self.assertEqual(editado.status_code, 200)
        self.assertEqual(editado.data['nombre'], 'Botines')

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(TipoProducto.objects.filter(slug='botas').exists())

    def test_crud_producto_con_todos_los_campos(self):
        self.client.force_login(self.staff)
        payload = {
            'tipo_producto': self.tipo.id,
            'nombre': 'Drako Pro',
            'descripcion': 'Referencia premium.',
            'genero': 'HOMBRE',
            'estilo': 'DEPORTIVO',
            'escala_talla': 'US',
            'precio_cop': '120000',
            'activo': True,
        }
        creado = self.client.post('/api/admin/productos/', payload, format='json')
        self.assertEqual(creado.status_code, 201, creado.data)
        self.assertEqual(creado.data['tipo_producto'], self.tipo.id)
        self.assertEqual(creado.data['marca'], 'Nike')  # procedencia interna oculta en UI
        self.assertEqual(creado.data['marca_slug'], 'nike')
        self.assertEqual(creado.data['slug'], 'drako-pro')
        self.assertEqual(creado.data['estilo'], 'DEPORTIVO')
        self.assertEqual(creado.data['precio_cop'], '120000')
        self.assertTrue(creado.data['activo'])
        self.assertNotIn('color_nombre', creado.data)
        self.assertNotIn('color_secundario', creado.data)
        self.assertEqual(creado.data['combinaciones'], [])

        url = f'/api/admin/productos/{creado.data["id"]}/'
        editado = self.client.patch(
            url, {'precio_cop': '135000', 'activo': False}, format='json'
        )
        self.assertEqual(editado.status_code, 200, editado.data)
        self.assertEqual(editado.data['precio_cop'], '135000')
        self.assertFalse(editado.data['activo'])
        self.assertEqual(editado.data['slug'], 'drako-pro')

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(Producto.objects.filter(slug='drako-pro').exists())

    def test_producto_ignora_claves_de_color_heredadas(self):
        """El producto ya no es fuente de color; las claves viejas no se persisten."""
        self.client.force_login(self.staff)
        creado = self.client.post(
            '/api/admin/productos/',
            {
                'tipo_producto': self.tipo.id,
                'nombre': 'Sin colores en producto',
                'precio_cop': '85000',
                'color_nombre': 'Raro',
                'color_secundario': 'Morado',
            },
            format='json',
        )
        self.assertEqual(creado.status_code, 201, creado.data)
        self.assertNotIn('color_nombre', creado.data)
        self.assertNotIn('color_secundario', creado.data)
        self.assertFalse(
            hasattr(Producto.objects.get(pk=creado.data['id']), 'color_nombre')
        )

    def test_combinacion_rechaza_duplicado_longitud_y_sin_principal(self):
        self.client.force_login(self.staff)
        sin_principal = Producto.objects.create(
            tipo_producto=self.tipo,
            marca=self.marca,
            nombre='Sin combinación',
            slug='sin-combinacion',
            precio_cop=Decimal('85000'),
        )
        base = {'producto': sin_principal.id}

        sin_principal_resp = self.client.post(
            '/api/admin/combinaciones/',
            {**base, 'nombre': 'Negros', 'es_principal': False},
            format='json',
        )
        self.assertEqual(sin_principal_resp.status_code, 400)
        self.assertIn('es_principal', sin_principal_resp.data)

        larga = self.client.post(
            '/api/admin/combinaciones/',
            {**base, 'nombre': 'A' * 61, 'es_principal': True},
            format='json',
        )
        self.assertEqual(larga.status_code, 400)
        self.assertIn('nombre', larga.data)

        creada = self.client.post(
            '/api/admin/combinaciones/',
            {**base, 'nombre': 'Blanco/Azul', 'es_principal': True},
            format='json',
        )
        self.assertEqual(creada.status_code, 201, creada.data)
        duplicada = self.client.post(
            '/api/admin/combinaciones/',
            {**base, 'nombre': 'blanco/azul', 'es_principal': True},
            format='json',
        )
        self.assertEqual(duplicada.status_code, 400)
        self.assertIn('nombre', duplicada.data)

    def test_crud_combinaciones_y_cambio_de_principal(self):
        self.client.force_login(self.staff)
        creada = self.client.post(
            '/api/admin/combinaciones/',
            {
                'producto': self.producto.id,
                'nombre': 'Blanco/Azul',
                'es_principal': True,
                'orden': 2,
            },
            format='json',
        )
        self.assertEqual(creada.status_code, 201, creada.data)
        self.assertFalse(CombinacionColor.objects.get(pk=self.combinacion.pk).es_principal)
        self.assertTrue(CombinacionColor.objects.get(pk=creada.data['id']).es_principal)

        filtradas = self.client.get(
            '/api/admin/combinaciones/', {'producto': self.producto.id}
        )
        self.assertEqual(filtradas.status_code, 200)
        self.assertEqual(len(filtradas.data), 3)

        url = f'/api/admin/combinaciones/{creada.data["id"]}/'
        promovida = self.client.patch(
            f'/api/admin/combinaciones/{self.otra_combinacion.id}/',
            {'es_principal': True},
            format='json',
        )
        self.assertEqual(promovida.status_code, 200, promovida.data)
        self.assertFalse(CombinacionColor.objects.get(pk=creada.data['id']).es_principal)
        self.assertTrue(CombinacionColor.objects.get(pk=self.otra_combinacion.id).es_principal)

        self.assertEqual(self.client.delete(url).status_code, 204)
        ultima = f'/api/admin/combinaciones/{self.otra_combinacion.id}/'
        rechazada = self.client.delete(ultima)
        self.assertEqual(rechazada.status_code, 400)
        self.assertTrue(CombinacionColor.objects.filter(pk=self.otra_combinacion.pk).exists())

    def test_cambio_principal_en_orden_del_editor_corregido(self):
        """Regresión Hito A: el borrador trae la democión antes que la promoción.

        El backend sigue siendo autoridad: la democión aislada devuelve 400.
        El cliente reordena el lote (promociones/altas primero) y la secuencia
        completa de guardado termina con una sola principal.
        """
        self.client.force_login(self.staff)
        borrador = [
            {
                'localId': 'antigua',
                'id': self.combinacion.id,
                'nombre': 'Morado',
                'es_principal': False,
                'orden': 0,
            },
            {
                'localId': 'nueva',
                'id': self.otra_combinacion.id,
                'nombre': 'Teal',
                'es_principal': True,
                'orden': 1,
            },
            {
                'localId': 'reciente',
                'id': None,
                'nombre': 'Blanco/Azul',
                'es_principal': False,
                'orden': 2,
            },
        ]

        # Orden real del editor sin corregir: la antigua principal va primero.
        rechazada = self.client.patch(
            f'/api/admin/combinaciones/{borrador[0]["id"]}/',
            {
                'producto': self.producto.id,
                'nombre': borrador[0]['nombre'],
                'es_principal': borrador[0]['es_principal'],
                'orden': borrador[0]['orden'],
            },
            format='json',
        )
        self.assertEqual(rechazada.status_code, 400)
        self.assertIn('es_principal', rechazada.data)
        self.assertTrue(CombinacionColor.objects.get(pk=self.combinacion.pk).es_principal)

        # Espejo de sincronizarCombinaciones(): true primero, demociones después.
        ordenadas = [fila for fila in borrador if fila['es_principal']] + [
            fila for fila in borrador if not fila['es_principal']
        ]
        self.assertEqual(ordenadas[0]['localId'], 'nueva')

        estados = []
        for combinacion in ordenadas:
            cuerpo = {
                'producto': self.producto.id,
                'nombre': combinacion['nombre'],
                'es_principal': combinacion['es_principal'],
                'orden': combinacion['orden'],
            }
            if combinacion['id'] is None:
                respuesta = self.client.post(
                    '/api/admin/combinaciones/', cuerpo, format='json'
                )
            else:
                respuesta = self.client.patch(
                    f'/api/admin/combinaciones/{combinacion["id"]}/',
                    cuerpo,
                    format='json',
                )
            estados.append(respuesta.status_code)
            self.assertIn(respuesta.status_code, (200, 201), respuesta.data)

        self.assertEqual(estados, [200, 200, 201])
        principales = list(
            CombinacionColor.objects.filter(
                producto=self.producto, es_principal=True
            ).values_list('id', flat=True)
        )
        self.assertEqual(principales, [self.otra_combinacion.id])
        self.assertEqual(
            set(
                CombinacionColor.objects.filter(producto=self.producto).values_list(
                    'nombre', flat=True
                )
            ),
            {'Morado', 'Teal', 'Blanco/Azul'},
        )

        print(
            'SMOKE HITO A CORRECCION OK: editor democion->promocion 400 '
            '(backend autoridad); lote corregido estados=[200, 200, 201]; '
            f'principales={principales} (una; sin 400 en el lote).'
        )

    def test_producto_autogenera_slug_y_marca_interna(self):
        self.client.force_login(self.staff)
        payload = {
            'tipo_producto': self.tipo.id,
            'nombre': 'Drako Auto',
            'precio_cop': '99000',
        }
        creado = self.client.post('/api/admin/productos/', payload, format='json')
        self.assertEqual(creado.status_code, 201, creado.data)
        self.assertEqual(creado.data['slug'], 'drako-auto')
        self.assertEqual(creado.data['marca_slug'], self.marca.slug)
        self.assertEqual(creado.data['marca'], self.marca.nombre)

    def test_producto_sin_marcas_internas_falla_claro(self):
        self.client.force_login(self.staff)
        Producto.objects.all().delete()
        Marca.objects.all().delete()
        respuesta = self.client.post(
            '/api/admin/productos/',
            {
                'tipo_producto': self.tipo.id,
                'nombre': 'Sin marca',
                'precio_cop': '99000',
            },
            format='json',
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('marca_slug', respuesta.data)

    def test_producto_actualizar_no_regenera_slug(self):
        self.client.force_login(self.staff)
        url = f'/api/admin/productos/{self.producto.id}/'
        editado = self.client.patch(url, {'nombre': 'Nombre cambiado'}, format='json')
        self.assertEqual(editado.status_code, 200, editado.data)
        self.assertEqual(editado.data['slug'], 'drako-base')

    def test_producto_slug_explicito_duplicado_se_sufija(self):
        self.client.force_login(self.staff)
        payload = {
            'tipo_producto': self.tipo.id,
            'nombre': 'Producto duplicado',
            'slug': self.producto.slug,
            'precio_cop': '99000',
        }
        creado = self.client.post('/api/admin/productos/', payload, format='json')
        self.assertEqual(creado.status_code, 201, creado.data)
        self.assertEqual(creado.data['slug'], f'{self.producto.slug}-2')
        self.assertTrue(Producto.objects.filter(slug=f'{self.producto.slug}-2').exists())

    def test_crud_marca_con_logo_svg(self):
        self.client.force_login(self.staff)
        svg = SimpleUploadedFile(
            'prueba.svg',
            b'<svg xmlns="http://www.w3.org/2000/svg"></svg>',
            content_type='image/svg+xml',
        )
        creada = self.client.post(
            '/api/admin/marcas/',
            {'nombre': 'Nueva Marca', 'slug': 'nueva-marca', 'logo': svg},
            format='multipart',
        )
        self.assertEqual(creada.status_code, 201, creada.data)
        self.assertTrue(creada.data['logo_url'].endswith('.svg'))

        url = f'/api/admin/marcas/{creada.data["id"]}/'
        editada = self.client.patch(url, {'nombre': 'Marca Editada'}, format='json')
        self.assertEqual(editada.status_code, 200, editada.data)
        self.assertEqual(editada.data['nombre'], 'Marca Editada')

        interna = self.client.get('/api/admin/marcas/')
        self.assertIn('Marca Editada', [m['nombre'] for m in interna.data])
        self.assertEqual(APIClient().get('/api/marcas/').status_code, 404)

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(Marca.objects.filter(slug='nueva-marca').exists())

    def test_marca_rechaza_extension_no_permitida(self):
        self.client.force_login(self.staff)
        respuesta = self.client.post(
            '/api/admin/marcas/',
            {
                'nombre': 'Logo malo',
                'slug': 'logo-malo',
                'logo': SimpleUploadedFile(
                    'logo.gif', b'GIF89a', content_type='image/gif'
                ),
            },
            format='multipart',
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('logo', respuesta.data)

    def test_crud_variante_y_filtro_por_producto(self):
        self.client.force_login(self.staff)
        creada = self.client.post(
            '/api/admin/variantes/',
            {
                'producto': self.producto.id,
                'talla': '42',
                'activo': True,
            },
            format='json',
        )
        self.assertEqual(creada.status_code, 201, creada.data)
        self.assertTrue(creada.data['activo'])
        self.assertEqual(set(creada.data), {'id', 'producto', 'talla', 'activo'})

        filtradas = self.client.get(
            '/api/admin/variantes/', {'producto': self.producto.id}
        )
        self.assertEqual(filtradas.status_code, 200)
        self.assertEqual(len(filtradas.data), 2)
        self.assertTrue(all(v['producto'] == self.producto.id for v in filtradas.data))

        url = f'/api/admin/variantes/{creada.data["id"]}/'
        editada = self.client.patch(url, {'activo': False}, format='json')
        self.assertEqual(editada.status_code, 200)
        self.assertFalse(editada.data['activo'])

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(VarianteTalla.objects.filter(talla='42').exists())

    def test_variante_duplicada_y_contrato_sin_stock_ni_disponible(self):
        self.client.force_login(self.staff)
        duplicada = self.client.post(
            '/api/admin/variantes/',
            {'producto': self.producto.id, 'talla': '40', 'activo': True},
            format='json',
        )
        self.assertEqual(duplicada.status_code, 400)

        admin = self.client.get('/api/admin/variantes/')
        self.assertIn('activo', _claves(admin.data))
        self.assertNotIn('stock', _claves(admin.data))
        self.assertNotIn('disponible', _claves(admin.data))

        publico = APIClient().get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(publico.status_code, 200)
        self.assertNotIn('stock', _claves(publico.data))
        self.assertNotIn('disponible', _claves(publico.data))

    def test_variante_rechaza_talla_mayor_a_20_caracteres(self):
        """CA-27: `max_length=20` se valida también en la API admin."""
        self.client.force_login(self.staff)
        talla_larga = 'x' * 21
        respuesta = self.client.post(
            '/api/admin/variantes/',
            {'producto': self.producto.id, 'talla': talla_larga, 'activo': True},
            format='json',
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('talla', respuesta.data)
        self.assertFalse(VarianteTalla.objects.filter(talla=talla_larga).exists())

    def test_desmarcar_talla_la_oculta_sin_borrarla(self):
        """El multi-check desmarca una talla: se oculta, no se elimina."""
        self.client.force_login(self.staff)
        url = f'/api/admin/variantes/{self.variante.id}/'
        ocultada = self.client.patch(url, {'activo': False}, format='json')
        self.assertEqual(ocultada.status_code, 200, ocultada.data)
        self.assertFalse(ocultada.data['activo'])

        # Sigue existiendo en la BD y en la API admin.
        self.assertTrue(VarianteTalla.objects.filter(pk=self.variante.id).exists())
        self.assertEqual(self.client.get(url).data['activo'], False)

        # Ya no se publica en el detalle ni responde al filtro por talla.
        publico = APIClient()
        detalle = publico.get(f'/api/products/{self.producto.slug}/')
        self.assertEqual(detalle.data['tallas'], [])
        filtrados = publico.get('/api/products/', {'talla': '40'})
        self.assertEqual(filtrados.data['count'], 0)

    def test_marcar_talla_oculta_la_vuelve_a_mostrar(self):
        """El multi-check marca una talla existente oculta: PATCH activo=True."""
        self.client.force_login(self.staff)
        self.variante.activo = False
        self.variante.save(update_fields=['activo'])
        url = f'/api/admin/variantes/{self.variante.id}/'
        mostrada = self.client.patch(url, {'activo': True}, format='json')
        self.assertEqual(mostrada.status_code, 200, mostrada.data)
        self.assertTrue(mostrada.data['activo'])

        detalle = APIClient().get(f'/api/products/{self.producto.slug}/')
        self.assertEqual([t['talla'] for t in detalle.data['tallas']], ['40'])

    def test_crud_imagen_con_upload_local(self):
        self.client.force_login(self.staff)
        creada = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': self.combinacion.id,
                'archivo': imagen_upload('admin-nueva.jpg'),
                'texto_alternativo': 'Vista lateral',
                'orden': 2,
                'es_principal': False,
            },
            format='multipart',
        )
        self.assertEqual(creada.status_code, 201, creada.data)
        self.assertIn('url', creada.data)
        self.assertTrue(creada.data['url'].endswith('.jpg'))

        filtradas = self.client.get(
            '/api/admin/imagenes/', {'producto': self.producto.id}
        )
        self.assertEqual(filtradas.status_code, 200)
        self.assertEqual(len(filtradas.data), 1)

        por_combinacion = self.client.get(
            '/api/admin/imagenes/',
            {'producto': self.producto.id, 'combinacion': self.combinacion.id},
        )
        self.assertEqual(por_combinacion.status_code, 200)
        self.assertEqual(len(por_combinacion.data), 1)
        self.assertEqual(por_combinacion.data[0]['combinacion'], self.combinacion.id)

        url = f'/api/admin/imagenes/{creada.data["id"]}/'
        editada = self.client.patch(url, {'texto_alternativo': 'Vista trasera'})
        self.assertEqual(editada.status_code, 200, editada.data)
        self.assertEqual(editada.data['texto_alternativo'], 'Vista trasera')

        self.assertEqual(self.client.delete(url).status_code, 204)
        self.assertFalse(Imagen.objects.filter(pk=creada.data['id']).exists())

    def test_solo_una_imagen_principal_por_combinacion(self):
        self.client.force_login(self.staff)
        primera = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': self.combinacion.id,
                'archivo': imagen_upload('principal-a.jpg'),
                'texto_alternativo': 'Principal A',
                'es_principal': True,
            },
            format='multipart',
        )
        self.assertEqual(primera.status_code, 201, primera.data)

        segunda = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': self.combinacion.id,
                'archivo': imagen_upload('principal-b.jpg'),
                'texto_alternativo': 'Principal B',
                'es_principal': True,
            },
            format='multipart',
        )
        self.assertEqual(segunda.status_code, 400)
        self.assertIn('es_principal', segunda.data)

        otra = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': self.otra_combinacion.id,
                'archivo': imagen_upload('principal-otra.jpg'),
                'texto_alternativo': 'Principal otra combinación',
                'es_principal': True,
            },
            format='multipart',
        )
        self.assertEqual(otra.status_code, 201, otra.data)

    def test_imagen_rechaza_combinacion_de_otro_producto(self):
        self.client.force_login(self.staff)
        otro = Producto.objects.create(
            tipo_producto=self.tipo,
            marca=self.marca,
            nombre='Otro producto',
            slug='otro-producto',
            precio_cop=Decimal('85000'),
        )
        combinacion_otro = CombinacionColor.objects.create(
            producto=otro, nombre='Rosa', es_principal=True
        )
        respuesta = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': combinacion_otro.id,
                'archivo': imagen_upload('incoherente.jpg'),
                'texto_alternativo': 'Incoherente',
            },
            format='multipart',
        )
        self.assertEqual(respuesta.status_code, 400)
        self.assertIn('combinacion', respuesta.data)

    def test_cambiar_principal_libera_la_actual_y_luego_asigna(self):
        self.client.force_login(self.staff)
        primera = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': self.combinacion.id,
                'archivo': imagen_upload('principal-inicial.jpg'),
                'texto_alternativo': 'Principal inicial',
                'es_principal': True,
            },
            format='multipart',
        )
        self.assertEqual(primera.status_code, 201, primera.data)

        segunda = self.client.post(
            '/api/admin/imagenes/',
            {
                'producto': self.producto.id,
                'combinacion': self.combinacion.id,
                'archivo': imagen_upload('principal-nueva.jpg'),
                'texto_alternativo': 'Principal nueva',
                'es_principal': False,
            },
            format='multipart',
        )
        self.assertEqual(segunda.status_code, 201, segunda.data)

        url_primera = f'/api/admin/imagenes/{primera.data["id"]}/'
        url_segunda = f'/api/admin/imagenes/{segunda.data["id"]}/'

        # El flujo del panel hace exactamente estos dos PATCH en este orden.
        liberada = self.client.patch(
            url_primera, {'es_principal': False}, format='json'
        )
        self.assertEqual(liberada.status_code, 200, liberada.data)
        asignada = self.client.patch(
            url_segunda, {'es_principal': True}, format='json'
        )
        self.assertEqual(asignada.status_code, 200, asignada.data)

        self.assertFalse(Imagen.objects.get(pk=primera.data['id']).es_principal)
        self.assertTrue(Imagen.objects.get(pk=segunda.data['id']).es_principal)

    def test_admin_producto_expone_imagen_principal_derivada_y_solo_lectura(self):
        """El editor ve la portada guardada de la combinación principal; no la escribe."""
        self.client.force_login(self.staff)
        url = f'/api/admin/productos/{self.producto.id}/'

        sin_imagen = self.client.get(url)
        self.assertEqual(sin_imagen.status_code, 200)
        self.assertIsNone(sin_imagen.data['imagen_principal'])

        primera = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.combinacion,
            archivo=imagen_upload('admin-portada-primera.jpg'),
            texto_alternativo='Primera por orden',
            orden=0,
        )
        portada = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.combinacion,
            archivo=imagen_upload('admin-portada-principal.jpg'),
            texto_alternativo='Portada de la combinación principal',
            orden=5,
            es_principal=True,
        )
        otra = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.otra_combinacion,
            archivo=imagen_upload('admin-portada-otra.jpg'),
            texto_alternativo='Portada de otra combinación',
            orden=0,
            es_principal=True,
        )

        respuesta = self.client.get(url)
        esperada = respuesta.wsgi_request.build_absolute_uri(portada.archivo.url)
        self.assertEqual(respuesta.data['imagen_principal'], esperada)
        self.assertTrue(esperada.startswith('http://'))

        listado = self.client.get('/api/admin/productos/')
        self.assertEqual(listado.status_code, 200)
        producto_listado = next(p for p in listado.data if p['id'] == self.producto.id)
        self.assertEqual(producto_listado['imagen_principal'], esperada)

        # `SerializerMethodField` es solo lectura: enviar la clave no persiste nada.
        editada = self.client.patch(
            url, {'imagen_principal': 'http://example.com/falsa.jpg'}, format='json'
        )
        self.assertEqual(editada.status_code, 200, editada.data)
        self.assertEqual(editada.data['imagen_principal'], esperada)
        self.assertEqual(
            set(
                Imagen.objects.filter(producto=self.producto).values_list(
                    'archivo', flat=True
                )
            ),
            {primera.archivo.name, portada.archivo.name, otra.archivo.name},
        )


class AdminLoginCsrfTests(APITestCase):
    """Regresión Hito 3: el login anónimo también valida CSRF en servidor."""

    def setUp(self):
        # sin este flag el Client desactiva las comprobaciones CSRF.
        self.client = APIClient(enforce_csrf_checks=True)
        self.staff = get_user_model().objects.create_user(
            username='admin-csrf', password='clave-segura-de-prueba', is_staff=True
        )

    def _token_de(self, respuesta):
        cookie = respuesta.cookies.get('csrftoken')
        self.assertIsNotNone(cookie)
        return cookie.value

    def test_csrf_endpoint_entrega_cookie_con_cliente_estricto(self):
        respuesta = self.client.get('/api/admin/csrf/')
        self.assertEqual(respuesta.status_code, 200)
        self.assertTrue(self._token_de(respuesta))

    def test_login_sin_cabecera_csrf_devuelve_403(self):
        self.client.get('/api/admin/csrf/')
        respuesta = self.client.post(
            '/api/admin/login/',
            {'username': 'admin-csrf', 'password': 'clave-segura-de-prueba'},
            format='json',
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')

    def test_login_con_cabecera_csrf_valida_devuelve_200_y_rota_token(self):
        token = self._token_de(self.client.get('/api/admin/csrf/'))
        respuesta = self.client.post(
            '/api/admin/login/',
            {'username': 'admin-csrf', 'password': 'clave-segura-de-prueba'},
            format='json',
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['username'], 'admin-csrf')
        self.assertNotEqual(self._token_de(respuesta), token)

    def test_login_cross_origin_permitido_con_csrf(self):
        origen = 'https://www.drakoshoes.com'
        token = self._token_de(
            self.client.get('/api/admin/csrf/', HTTP_ORIGIN=origen)
        )
        respuesta = self.client.post(
            '/api/admin/login/',
            {'username': 'admin-csrf', 'password': 'clave-segura-de-prueba'},
            format='json',
            HTTP_ORIGIN=origen,
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta.data['username'], 'admin-csrf')
        self.assertEqual(respuesta['Access-Control-Allow-Origin'], origen)
        self.assertEqual(respuesta['Access-Control-Allow-Credentials'], 'true')
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')

    def test_login_cross_origin_no_permitido_rechazado_por_csrf(self):
        token = self._token_de(
            self.client.get(
                '/api/admin/csrf/', HTTP_ORIGIN='https://www.drakoshoes.com'
            )
        )
        respuesta = self.client.post(
            '/api/admin/login/',
            {'username': 'admin-csrf', 'password': 'clave-segura-de-prueba'},
            format='json',
            HTTP_ORIGIN='https://evil.example.com',
            HTTP_X_CSRFTOKEN=token,
        )
        self.assertEqual(respuesta.status_code, 403)
        self.assertNotIn('Access-Control-Allow-Origin', respuesta)
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')

    def test_preflight_login_permite_csrf_y_json(self):
        origen = 'https://www.drakoshoes.com'
        respuesta = self.client.options(
            '/api/admin/login/',
            HTTP_ORIGIN=origen,
            HTTP_ACCESS_CONTROL_REQUEST_METHOD='POST',
            HTTP_ACCESS_CONTROL_REQUEST_HEADERS='content-type,x-csrftoken',
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(respuesta['Access-Control-Allow-Origin'], origen)
        self.assertEqual(respuesta['Access-Control-Allow-Credentials'], 'true')
        permitidos = {
            valor.strip().lower()
            for valor in (respuesta['Access-Control-Allow-Headers'] or '').split(',')
            if valor.strip()
        }
        self.assertIn('content-type', permitidos)
        self.assertIn('x-csrftoken', permitidos)
        self.assertEqual(respuesta['Cache-Control'], 'no-store, private')

    @override_settings(CSRF_COOKIE_DOMAIN='.drakoshoes.com')
    def test_csrf_cookie_se_comparte_con_www(self):
        respuesta = self.client.get(
            '/api/admin/csrf/', HTTP_ORIGIN='https://www.drakoshoes.com'
        )
        self.assertEqual(respuesta.status_code, 200)
        self.assertEqual(
            respuesta.cookies['csrftoken']['domain'], '.drakoshoes.com'
        )
