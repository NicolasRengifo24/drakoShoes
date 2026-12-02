"""Pruebas de la función de datos de la migración 0004.

Se invoca la función con el registry global de Django: los modelos actuales
tienen los mismos campos usados por la migración y `schema_editor` no se
utiliza. Así se cubre también el typo `Zapatatillas` sin depender del orden
de ejecución de `MigrationExecutor`.
"""

import importlib
from decimal import Decimal

from django.apps import apps
from django.db import migrations
from django.test import TestCase

from backend.catalog.models import Marca, Producto, TipoProducto

unificar = importlib.import_module(
    'backend.catalog.migrations.0004_unificar_tipo_zapatillas'
).unificar_tipo_zapatillas
migracion_0007 = importlib.import_module(
    'backend.catalog.migrations.0007_estilo_producto'
).Migration
migracion_0008 = importlib.import_module(
    'backend.catalog.migrations.0008_combinaciones_color'
).Migration


class UnificarTipoZapatillasTests(TestCase):
    def setUp(self):
        self.marca = Marca.objects.create(nombre='Nike', slug='nike-migracion')

    def crear_producto(self, tipo, slug):
        return Producto.objects.create(
            tipo_producto=tipo,
            nombre='Producto de prueba',
            marca=self.marca,
            slug=slug,
            genero='UNISEX',
            escala_talla='CO',
            precio_cop=Decimal('85000'),
        )

    def test_unifica_typo_en_nombre_y_en_slug(self):
        canonico, _ = TipoProducto.objects.get_or_create(
            slug='zapatillas', defaults={'nombre': 'Zapatillas'}
        )
        por_nombre = TipoProducto.objects.create(
            nombre='Zapatatillas', slug='legacy-por-nombre'
        )
        por_slug = TipoProducto.objects.create(
            nombre='Otro nombre', slug='Zapatatillas'
        )
        producto_nombre = self.crear_producto(por_nombre, 'prod-legacy-nombre')
        producto_slug = self.crear_producto(por_slug, 'prod-legacy-slug')

        unificar(apps, None)
        # La función es idempotente: una segunda pasada no debe cambiar nada.
        unificar(apps, None)

        self.assertFalse(TipoProducto.objects.filter(pk=por_nombre.pk).exists())
        self.assertFalse(TipoProducto.objects.filter(pk=por_slug.pk).exists())
        producto_nombre.refresh_from_db()
        producto_slug.refresh_from_db()
        self.assertEqual(producto_nombre.tipo_producto_id, canonico.pk)
        self.assertEqual(producto_slug.tipo_producto_id, canonico.pk)
        self.assertEqual(TipoProducto.objects.filter(slug='zapatillas').count(), 1)


class MigracionEstiloProductoTests(TestCase):
    def test_0007_anade_estilo_con_default_casual_sin_tocar_marca(self):
        self.assertEqual(
            migracion_0007.dependencies,
            [('catalog', '0006_eliminar_stock_disponible')],
        )
        self.assertEqual(len(migracion_0007.operations), 1)
        operacion = migracion_0007.operations[0]
        self.assertEqual(operacion.model_name, 'producto')
        self.assertEqual(operacion.name, 'estilo')
        self.assertEqual(operacion.field.default, 'CASUAL')
        self.assertEqual(
            [valor for valor, _ in operacion.field.choices], ['CASUAL', 'DEPORTIVO']
        )
        nombres = [getattr(op, 'name', None) for op in migracion_0007.operations]
        self.assertNotIn('marca', nombres)


class MigracionCombinacionesColorTests(TestCase):
    def test_0008_hace_backfill_antes_de_eliminar_columnas(self):
        self.assertEqual(
            migracion_0008.dependencies, [('catalog', '0007_estilo_producto')]
        )
        tipos = [type(op) for op in migracion_0008.operations]
        self.assertIn(migrations.RunPython, tipos)
        self.assertIn(migrations.RemoveField, tipos)
        self.assertLess(
            tipos.index(migrations.RunPython), tipos.index(migrations.RemoveField)
        )
        eliminadas = [
            op.name
            for op in migracion_0008.operations
            if isinstance(op, migrations.RemoveField) and op.model_name == 'producto'
        ]
        self.assertEqual(eliminadas, ['color_nombre', 'color_secundario'])
        self.assertTrue(
            callable(
                importlib.import_module(
                    'backend.catalog.migrations.0008_combinaciones_color'
                ).crear_combinaciones_desde_color
            )
        )
