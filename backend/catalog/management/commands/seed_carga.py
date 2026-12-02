r"""Comando de gestión: genera datos de prueba deterministas para carga.

Uso habitual (siempre contra una base de datos de prueba, nunca producción)::

    .\venv\Scripts\python.exe manage.py seed_carga --dry-run --productos 5
    .\venv\Scripts\python.exe manage.py seed_carga --confirm
    .\venv\Scripts\python.exe manage.py seed_carga --clear --confirm

Los productos creados usan el prefijo ``carga-`` en el slug y el nombre
``Carga Producto NNNN`` para que la limpieza quede acotada. No se borran
archivos del storage: al eliminar los productos sus filas de imagen
desaparecen por cascada, pero los archivos pueden quedar huérfanos.
"""

import random
from decimal import Decimal
from io import BytesIO

from django.core.files.base import ContentFile
from django.core.files.storage import default_storage
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction
from django.utils import timezone
from PIL import Image as PilImage

PREFIJO = 'carga-'
SLUG_TIPO = 'carga-tipo'
SLUG_MARCA = 'carga-marca'
TAMANO_LOTE = 500

# Pool SOLO de tallas colombianas (CO): enteras 36-50 y medias 36.5-45.5.
# Los productos se crean con `escala_talla='CO'` para que el pool sea coherente.
# Si se piden más tallas que las del pool, se generan enteras CO adicionales
# (51, 52, ...) de forma determinista.
_POOL_TALLAS = (
    [str(talla) for talla in range(36, 51)]
    + [f'{talla}.5' for talla in range(36, 46)]
)

_COMBINACIONES = [
    'Negro',
    'Morado',
    'Canela',
    'Beige',
    'Blanco',
    'Rosa',
    'Teal',
    'Blanco/Azul',
    'Verde/Amarillo',
    'Gris',
    'Café',
    'Azul',
]


def _tallas_unicas(cantidad, rnd):
    """Devuelve `cantidad` tallas únicas; el set evita violar unique_together."""
    if cantidad <= 0:
        return []
    pool = list(_POOL_TALLAS)
    siguiente = 51
    while len(pool) < cantidad:
        pool.append(str(siguiente))
        siguiente += 1
    vistos = set()
    tallas = []
    for talla in rnd.sample(pool, cantidad):
        if talla in vistos:
            continue
        vistos.add(talla)
        tallas.append(talla)
    return tallas


def _nombres_unicos(cantidad, rnd, base):
    """Nombres únicos por producto (la constraint compara sin mayúsculas)."""
    if cantidad <= 0:
        return []
    pool = list(base)
    while len(pool) < cantidad:
        pool.append(f'Combinación {len(pool) + 1}')
    vistos = set()
    nombres = []
    for nombre in rnd.sample(pool, cantidad):
        clave = nombre.lower()
        if clave in vistos:
            continue
        vistos.add(clave)
        nombres.append(nombre)
    return nombres


def _jpeg_bytes(rnd):
    """Genera un JPEG pequeño en memoria; no requiere archivos externos."""
    color = (rnd.randint(0, 255), rnd.randint(0, 255), rnd.randint(0, 255))
    imagen = PilImage.new('RGB', (200, 200), color)
    buffer = BytesIO()
    imagen.save(buffer, format='JPEG', quality=70)
    return buffer.getvalue()


class Command(BaseCommand):
    help = (
        'Genera productos deterministas con prefijo "carga-" para pruebas '
        'de carga. Requiere --confirm para escribir; --dry-run solo reporta.'
    )

    def add_arguments(self, parser):
        parser.add_argument(
            '--productos', type=int, default=500,
            help='Cantidad de productos a crear (default: 500).',
        )
        parser.add_argument(
            '--variantes', type=int, default=10,
            help='Tallas únicas por producto, escala CO (default: 10).',
        )
        parser.add_argument(
            '--combinaciones', type=int, default=2,
            help=(
                'Combinaciones de color por producto (default: 2). Debe ser '
                '>= 1 cuando --productos > 0 (exige una principal).'
            ),
        )
        parser.add_argument(
            '--imagenes', type=int, default=1,
            help='Imágenes por combinación (default: 1).',
        )
        parser.add_argument(
            '--clear', action='store_true',
            help='Elimina solo productos con slug que empiece por "carga-".',
        )
        parser.add_argument(
            '--confirm', action='store_true',
            help='Confirma la escritura en la base de datos.',
        )
        parser.add_argument(
            '--dry-run', action='store_true',
            help='Muestra el plan sin escribir en base de datos ni storage.',
        )
        parser.add_argument(
            '--seed', type=int, default=1234,
            help='Semilla para datos deterministas (default: 1234).',
        )

    def handle(self, *args, **opciones):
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

        self.Producto = Producto
        self.VarianteTalla = VarianteTalla
        self.CombinacionColor = CombinacionColor
        self.Imagen = Imagen
        self.TipoProducto = TipoProducto
        self.Marca = Marca
        self.Genero = Genero
        self.EstiloProducto = EstiloProducto

        cantidad_productos = opciones['productos']
        cantidad_variantes = opciones['variantes']
        cantidad_combinaciones = opciones['combinaciones']
        cantidad_imagenes = opciones['imagenes']
        seed = opciones['seed']

        if (
            cantidad_productos < 0
            or cantidad_variantes < 0
            or cantidad_combinaciones < 0
            or cantidad_imagenes < 0
        ):
            raise CommandError('Los conteos no pueden ser negativos.')

        if cantidad_productos > 0 and cantidad_combinaciones == 0:
            raise CommandError(
                '--combinaciones debe ser >= 1 cuando --productos > 0: cada '
                'producto necesita una combinación principal '
                '(constraint catalog_combinacion_principal_unica).'
            )

        existentes = Producto.objects.filter(slug__startswith=PREFIJO).count()

        if opciones['dry_run']:
            if opciones['clear']:
                self.stdout.write(
                    self.style.WARNING(
                        f'[dry-run] Se eliminarían {existentes} productos con '
                        f'slug "{PREFIJO}*".'
                    )
                )
            else:
                self._reportar_plan(
                    cantidad_productos,
                    cantidad_variantes,
                    cantidad_combinaciones,
                    cantidad_imagenes,
                    existentes,
                )
            self.stdout.write(self.style.WARNING('[dry-run] No se escribió nada.'))
            return

        if not opciones['confirm']:
            raise CommandError(
                'seed_carga escribe datos de prueba en la base de datos. '
                'Añade --confirm para ejecutarlo o usa --dry-run para ver el plan.'
            )

        if opciones['clear']:
            if existentes:
                Producto.objects.filter(slug__startswith=PREFIJO).delete()
            self.stdout.write(
                self.style.SUCCESS(
                    f'Limpieza terminada: {existentes} productos con slug '
                    f'"{PREFIJO}*" eliminados. El tipo y la marca de prueba se '
                    'conservan. Los archivos del storage pueden quedar '
                    'huérfanos; este comando no los borra.'
                )
            )
            return

        if existentes:
            raise CommandError(
                f'Ya existen {existentes} productos con slug "{PREFIJO}*". '
                'Ejecuta `seed_carga --clear --confirm` antes de volver a sembrar.'
            )

        self._sembrar(
            cantidad_productos,
            cantidad_variantes,
            cantidad_combinaciones,
            cantidad_imagenes,
            seed,
        )

    def _reportar_plan(
        self,
        cantidad_productos,
        cantidad_variantes,
        cantidad_combinaciones,
        cantidad_imagenes,
        existentes,
    ):
        total_variantes = cantidad_productos * cantidad_variantes
        total_combinaciones = cantidad_productos * cantidad_combinaciones
        total_imagenes = total_combinaciones * cantidad_imagenes
        self.stdout.write('[dry-run] Plan de seed_carga:')
        self.stdout.write(f'  Productos: {cantidad_productos}')
        self.stdout.write(f'  Variantes de talla: {total_variantes}')
        self.stdout.write(f'  Combinaciones de color: {total_combinaciones}')
        self.stdout.write(f'  Imágenes: {total_imagenes}')
        self.stdout.write(
            f'  Tipo de producto: {SLUG_TIPO} / Marca: {SLUG_MARCA} (se reutilizan).'
        )
        if existentes:
            self.stdout.write(
                self.style.WARNING(
                    f'  Aviso: ya existen {existentes} productos con slug '
                    f'"{PREFIJO}*"; un run real abortaría. Usa --clear antes. '
                    'En --dry-run no se modifican.'
                )
            )

    @transaction.atomic
    def _sembrar(
        self,
        cantidad_productos,
        cantidad_variantes,
        cantidad_combinaciones,
        cantidad_imagenes,
        seed,
    ):
        rnd = random.Random(seed)
        tipo, _ = self.TipoProducto.objects.get_or_create(
            slug=SLUG_TIPO, defaults={'nombre': 'Carga Tipo Producto'}
        )
        marca, _ = self.Marca.objects.get_or_create(
            slug=SLUG_MARCA, defaults={'nombre': 'Carga Marca'}
        )

        # `bulk_create` no llama a `pre_save()`, así que los campos auto_now se
        # rellenan explícitamente para no insertar NULL.
        ahora = timezone.now()
        productos = []
        for indice in range(1, cantidad_productos + 1):
            productos.append(
                self.Producto(
                    tipo_producto=tipo,
                    marca=marca,
                    nombre=f'Carga Producto {indice:04d}',
                    slug=f'{PREFIJO}producto-{indice:04d}',
                    precio_cop=Decimal(rnd.randint(80_000, 450_000)),
                     genero=rnd.choice(self.Genero.values),
                     estilo=rnd.choice(self.EstiloProducto.values),
                     escala_talla='CO',
                    descripcion=(
                        'Producto de prueba generado por seed_carga '
                        f'({indice:04d}).'
                    ),
                    activo=True,
                    creado=ahora,
                    actualizado=ahora,
                )
            )
        self.Producto.objects.bulk_create(productos, batch_size=TAMANO_LOTE)

        variantes = []
        for producto in productos:
            for talla in _tallas_unicas(cantidad_variantes, rnd):
                variantes.append(
                    self.VarianteTalla(
                        producto=producto, talla=talla, activo=True
                    )
                )
        self.VarianteTalla.objects.bulk_create(variantes, batch_size=TAMANO_LOTE)

        combinaciones = []
        combinaciones_por_producto = []
        for producto in productos:
            grupo = []
            nombres = _nombres_unicos(
                cantidad_combinaciones, rnd, _COMBINACIONES
            )
            for orden, nombre in enumerate(nombres):
                combinacion = self.CombinacionColor(
                    producto=producto,
                    nombre=nombre,
                    es_principal=(orden == 0),
                    orden=orden,
                )
                grupo.append(combinacion)
                combinaciones.append(combinacion)
            combinaciones_por_producto.append(grupo)
        self.CombinacionColor.objects.bulk_create(
            combinaciones, batch_size=TAMANO_LOTE
        )

        total_imagenes = 0
        imagenes = []
        for producto, grupo in zip(productos, combinaciones_por_producto):
            for combinacion in grupo:
                for orden in range(cantidad_imagenes):
                    datos = _jpeg_bytes(rnd)
                    nombre_archivo = (
                        f'catalog/productos/{producto.slug}-'
                        f'combo-{combinacion.orden + 1}-img-{orden + 1}.jpg'
                    )
                    ruta = default_storage.save(
                        nombre_archivo, ContentFile(datos, name=nombre_archivo)
                    )
                    imagenes.append(
                        self.Imagen(
                            producto=producto,
                            combinacion=combinacion,
                            archivo=ruta,
                            texto_alternativo=(
                                f'Carga {producto.slug} {combinacion.nombre} '
                                f'imagen {orden + 1}'
                            )[:200],
                            orden=orden,
                            es_principal=(orden == 0),
                        )
                    )
                    total_imagenes += 1
        self.Imagen.objects.bulk_create(imagenes, batch_size=TAMANO_LOTE)

        self.stdout.write(
            self.style.SUCCESS(
                'Seed de carga completado: '
                f'{len(productos)} productos, {len(variantes)} variantes, '
                f'{len(combinaciones)} combinaciones, {total_imagenes} imágenes. '
                f'Tipo="{tipo.slug}", marca="{marca.slug}", seed={seed}.'
            )
        )
