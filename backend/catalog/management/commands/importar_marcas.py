r"""Comando de gestión: importa los SVG de procedencia interna al storage.

Uso: ``.\venv\Scripts\python.exe manage.py importar_marcas``

No es un seed de migración: se ejecuta explícitamente y es idempotente.
Los SVG de origen viven fuera de `frontend/public/` y de los staticfiles de
Django, por lo que no son servidos públicamente. No se crea Drako porque
Drako es la tienda, no una marca de producto.
"""

from pathlib import Path

from django.conf import settings
from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand

ARCHIVOS_MARCA = {
    'nike.svg': ('Nike', 'nike'),
    'adidas.svg': ('Adidas', 'adidas'),
    'under-armour.svg': ('Under Armour', 'under-armour'),
    'new-balance.svg': ('New Balance', 'new-balance'),
    'asics.svg': ('ASICS', 'asics'),
    'dc-shoes.svg': ('DC Shoes', 'dc'),
    'jordan.svg': ('Jordan', 'jordan'),
}

ORIGEN = Path(settings.BASE_DIR) / 'backend' / 'catalog' / 'recursos' / 'marcas'
DESTINO = 'catalog/marcas'


class Command(BaseCommand):
    help = 'Crea/actualiza las 7 marcas desde backend/catalog/recursos/marcas (privado).'

    def handle(self, *args, **opciones):
        from backend.catalog.models import Marca

        origen = ORIGEN
        creadas = 0
        actualizadas = 0

        for archivo, (nombre, slug) in ARCHIVOS_MARCA.items():
            ruta = origen / archivo
            if not ruta.is_file():
                self.stderr.write(self.style.ERROR(f'Falta {ruta}'))
                continue

            contenido = ruta.read_bytes()
            ruta_destino = f'{DESTINO}/{archivo}'
            if not (
                default_storage.exists(ruta_destino)
                and default_storage.size(ruta_destino) == len(contenido)
            ):
                if default_storage.exists(ruta_destino):
                    default_storage.delete(ruta_destino)
                default_storage.save(
                    ruta_destino, ContentFile(contenido, name=archivo)
                )

            marca, creada = Marca.objects.update_or_create(
                slug=slug,
                defaults={'nombre': nombre, 'logo': ruta_destino},
            )
            if creada:
                creadas += 1
            else:
                actualizadas += 1
            self.stdout.write(
                f'{"Creada" if creada else "Actualizada"}: {marca.nombre} '
                f'({marca.slug}) -> {marca.logo.name}'
            )

        self.stdout.write(
            self.style.SUCCESS(
                f'Marcas importadas: {creadas} creadas, {actualizadas} actualizadas, '
                f'{len(ARCHIVOS_MARCA)} esperadas. Sin marca Drako (es la tienda).'
            )
        )
