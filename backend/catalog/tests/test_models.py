from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase, override_settings

from backend.catalog.models import (
    ColorProducto,
    CombinacionColor,
    EstiloProducto,
    Imagen,
    Marca,
    Producto,
    TipoProducto,
    VarianteTalla,
)

from .helpers import LOCAL_STORAGES, MEDIA_TEMP, imagen_upload


@override_settings(MEDIA_ROOT=MEDIA_TEMP, STORAGES=LOCAL_STORAGES)
class ModelosCatalogoTests(TestCase):
    def setUp(self):
        self.tipo, _ = TipoProducto.objects.get_or_create(
            nombre='Zapatillas', slug='zapatillas'
        )
        self.marca = Marca.objects.create(nombre='Nike', slug='nike')
        self.producto = Producto.objects.create(
            tipo_producto=self.tipo,
            marca=self.marca,
            nombre='Zapatilla Drako Base',
            slug='zapatilla-drako-base',
            genero='UNISEX',
            escala_talla='CO',
            precio_cop=Decimal('85000'),
        )
        self.principal = CombinacionColor.objects.create(
            producto=self.producto, nombre='Morado', es_principal=True
        )
        self.secundaria = CombinacionColor.objects.create(
            producto=self.producto, nombre='Teal', orden=1
        )

    def test_etiqueta_libre_validada_sin_ampliar_choices(self):
        self.assertEqual(
            [valor for valor, _ in ColorProducto.choices],
            ['Negro', 'Morado', 'Canela', 'Beige', 'Blanco', 'Rosa', 'Teal'],
        )
        CombinacionColor.objects.create(
            producto=self.producto, nombre='Blanco/Azul', orden=2
        ).full_clean()
        libre = CombinacionColor(
            producto=self.producto, nombre='  Verde/Amarillo  ', orden=3
        )
        libre.full_clean()
        self.assertEqual(libre.nombre, 'Verde/Amarillo')

        vacia = CombinacionColor(producto=self.producto, nombre='   ', orden=4)
        with self.assertRaises(ValidationError) as contexto:
            vacia.clean()
        self.assertIn('nombre', contexto.exception.message_dict)

        larga = CombinacionColor(producto=self.producto, nombre='A' * 61, orden=5)
        with self.assertRaises(ValidationError) as contexto:
            larga.clean()
        self.assertIn('nombre', contexto.exception.message_dict)

        duplicada = CombinacionColor(
            producto=self.producto, nombre='blanco/AZUL', orden=6
        )
        with self.assertRaises(ValidationError) as contexto:
            duplicada.clean()
        self.assertIn('nombre', contexto.exception.message_dict)

    def test_exactamente_una_combinacion_principal(self):
        otra_principal = CombinacionColor(
            producto=self.producto, nombre='Negros', es_principal=True
        )
        with self.assertRaises(ValidationError) as contexto:
            otra_principal.clean()
        self.assertIn('es_principal', contexto.exception.message_dict)

        self.principal.es_principal = False
        with self.assertRaises(ValidationError) as contexto:
            self.principal.clean()
        self.assertIn('es_principal', contexto.exception.message_dict)

        self.principal.save(update_fields=['es_principal'])
        self.secundaria.es_principal = True
        self.secundaria.clean()

    def test_solo_una_imagen_principal_por_combinacion(self):
        primera = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.principal,
            archivo=imagen_upload('modelo-primera.jpg'),
            texto_alternativo='Primera',
            orden=1,
            es_principal=True,
        )
        segunda = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.principal,
            archivo=imagen_upload('modelo-segunda.jpg'),
            texto_alternativo='Segunda',
            orden=2,
        )
        segunda.es_principal = True
        with self.assertRaises(ValidationError) as contexto:
            segunda.clean()
        self.assertIn('es_principal', contexto.exception.message_dict)

        # Otra combinación sí puede tener su propia imagen principal.
        de_otra = Imagen.objects.create(
            producto=self.producto,
            combinacion=self.secundaria,
            archivo=imagen_upload('modelo-teal.jpg'),
            texto_alternativo='Teal',
            es_principal=True,
        )
        de_otra.clean()

        primera.es_principal = False
        primera.save(update_fields=['es_principal'])
        segunda.clean()

    def test_imagen_rechaza_combinacion_de_otro_producto(self):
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
        imagen = Imagen(
            producto=self.producto,
            combinacion=combinacion_otro,
            archivo=imagen_upload('incoherente.jpg'),
            texto_alternativo='Incoherente',
        )
        with self.assertRaises(ValidationError) as contexto:
            imagen.clean()
        self.assertIn('combinacion', contexto.exception.message_dict)

    def test_precio_positivo(self):
        self.producto.precio_cop = Decimal('0')
        with self.assertRaises(ValidationError) as contexto:
            self.producto.full_clean()
        self.assertIn('precio_cop', contexto.exception.message_dict)

    def test_estilo_choices_y_default(self):
        self.assertEqual(
            [valor for valor, _ in EstiloProducto.choices], ['CASUAL', 'DEPORTIVO']
        )
        self.assertEqual(self.producto.estilo, EstiloProducto.CASUAL)
        self.producto.estilo = EstiloProducto.DEPORTIVO
        self.producto.full_clean()
        self.producto.save(update_fields=['estilo'])
        self.assertEqual(
            Producto.objects.get(pk=self.producto.pk).estilo, 'DEPORTIVO'
        )

    def test_representaciones_legibles_sin_marca(self):
        self.assertEqual(str(self.tipo), 'Zapatillas')
        self.assertEqual(str(self.marca), 'Nike')
        self.assertEqual(str(self.producto), 'Zapatilla Drako Base')
        self.assertNotIn('Nike', str(self.producto))
        self.assertIn('Morado', str(self.principal))
        variante = VarianteTalla.objects.create(producto=self.producto, talla='37')
        self.assertIn('37', str(variante))

    def test_modelo_sin_stock_ni_estado_disponible(self):
        campos_producto = {campo.name for campo in Producto._meta.get_fields()}
        campos_variante = {campo.name for campo in VarianteTalla._meta.get_fields()}
        self.assertNotIn('stock', campos_producto)
        self.assertNotIn('stock', campos_variante)
        self.assertNotIn('color_nombre', campos_producto)
        self.assertNotIn('color_secundario', campos_producto)
        self.assertFalse(hasattr(self.producto, 'disponible'))

        variante = VarianteTalla.objects.create(producto=self.producto, talla='39')
        self.assertFalse(hasattr(variante, 'disponible'))
        self.assertTrue(variante.activo)  # significa visible, no disponible
        self.assertEqual(
            VarianteTalla._meta.get_field('activo').verbose_name,
            'visible en el catálogo',
        )
