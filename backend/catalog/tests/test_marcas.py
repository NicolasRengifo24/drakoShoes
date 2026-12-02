"""Pruebas del comando de marcas y del seed único de tipo (Hito 3.1)."""

from io import StringIO
from pathlib import Path

from django.conf import settings
from django.core.files.storage import default_storage
from django.core.management import call_command
from django.test import TestCase, override_settings

from backend.catalog.management.commands.importar_marcas import ORIGEN
from backend.catalog.models import Marca, Producto, TipoProducto

from .helpers import LOCAL_STORAGES, MEDIA_TEMP


@override_settings(MEDIA_ROOT=MEDIA_TEMP, STORAGES=LOCAL_STORAGES)
class ImportarMarcasTests(TestCase):
    def test_importacion_idempotente_y_logos_accesibles(self):
        self.assertEqual(ORIGEN.parts[-4:], ('backend', 'catalog', 'recursos', 'marcas'))
        publico = Path(settings.BASE_DIR) / 'frontend' / 'public' / 'marcas'
        self.assertEqual(list(publico.glob('*.svg')), [])

        call_command('importar_marcas', stdout=StringIO(), stderr=StringIO())

        esperadas = {
            'nike': ('Nike', 'nike.svg'),
            'adidas': ('Adidas', 'adidas.svg'),
            'under-armour': ('Under Armour', 'under-armour.svg'),
            'new-balance': ('New Balance', 'new-balance.svg'),
            'asics': ('ASICS', 'asics.svg'),
            'dc': ('DC Shoes', 'dc-shoes.svg'),
            'jordan': ('Jordan', 'jordan.svg'),
        }
        self.assertEqual(Marca.objects.count(), len(esperadas))
        for slug, (nombre, archivo) in esperadas.items():
            marca = Marca.objects.get(slug=slug)
            self.assertEqual(marca.nombre, nombre)
            self.assertEqual(marca.logo.name, f'catalog/marcas/{archivo}')
            self.assertTrue(default_storage.exists(marca.logo.name))

        self.assertFalse(Marca.objects.filter(nombre__iexact='Drako').exists())

        # Segunda ejecución: no duplica ni renomera archivos.
        call_command('importar_marcas', stdout=StringIO(), stderr=StringIO())
        self.assertEqual(Marca.objects.count(), len(esperadas))
        self.assertEqual(
            Marca.objects.get(slug='asics').logo.name, 'catalog/marcas/asics.svg'
        )

    def test_seed_unico_es_tipo_zapatillas_sin_productos(self):
        self.assertTrue(TipoProducto.objects.filter(slug='zapatillas').exists())
        self.assertEqual(Producto.objects.count(), 0)
