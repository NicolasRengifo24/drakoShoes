from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import FileExtensionValidator, MinValueValidator
from django.db import models
from django.db.models import CharField, Q, UniqueConstraint, Value
from django.db.models.functions import Cast, Concat, Lower

from .validators import validar_tamano_logo


class Genero(models.TextChoices):
    HOMBRE = 'HOMBRE', 'Hombre'
    MUJER = 'MUJER', 'Mujer'
    UNISEX = 'UNISEX', 'Unisex'


class EscalaTalla(models.TextChoices):
    CO = 'CO', 'Colombiana (CO)'
    US = 'US', 'Estados Unidos (US)'


class ColorProducto(models.TextChoices):
    """Nombres canónicos. El hex vive solo en el frontend, nunca en BD/API."""

    NEGRO = 'Negro', 'Negro'
    MORADO = 'Morado', 'Morado'
    CANELA = 'Canela', 'Canela'
    BEIGE = 'Beige', 'Beige'
    BLANCO = 'Blanco', 'Blanco'
    ROSA = 'Rosa', 'Rosa'
    TEAL = 'Teal', 'Teal'


class EstiloProducto(models.TextChoices):
    """Estilo de uso; distinto de `genero` y de `TipoProducto`."""

    CASUAL = 'CASUAL', 'Casual'
    DEPORTIVO = 'DEPORTIVO', 'Deportivo'


class Marca(models.Model):
    nombre = models.CharField('nombre', max_length=100)
    slug = models.SlugField('slug', max_length=100, unique=True)
    # FileField (no ImageField): los logos son SVG y Pillow no los abre.
    logo = models.FileField(
        'logo',
        upload_to='catalog/marcas/',
        blank=True,
        validators=[
            FileExtensionValidator(
                allowed_extensions=['svg', 'png', 'webp', 'jpg', 'jpeg']
            ),
            validar_tamano_logo,
        ],
    )

    class Meta:
        ordering = ['nombre']
        verbose_name = 'marca'
        verbose_name_plural = 'marcas'

    def __str__(self):
        return self.nombre


class TipoProducto(models.Model):
    nombre = models.CharField('nombre', max_length=100)
    slug = models.SlugField('slug', max_length=100, unique=True)

    class Meta:
        ordering = ['nombre']
        verbose_name = 'tipo de producto'
        verbose_name_plural = 'tipos de producto'

    def __str__(self):
        return self.nombre


class Producto(models.Model):
    tipo_producto = models.ForeignKey(
        TipoProducto,
        on_delete=models.PROTECT,
        related_name='productos',
        verbose_name='tipo de producto',
    )
    nombre = models.CharField('nombre', max_length=200)
    marca = models.ForeignKey(
        Marca,
        on_delete=models.PROTECT,
        related_name='productos',
        verbose_name='marca',
    )
    slug = models.SlugField('slug', max_length=200, unique=True)
    descripcion = models.TextField('descripción', blank=True)
    genero = models.CharField(
        'género', max_length=10, choices=Genero.choices, default=Genero.UNISEX
    )
    estilo = models.CharField(
        'estilo',
        max_length=10,
        choices=EstiloProducto.choices,
        default=EstiloProducto.CASUAL,
    )
    escala_talla = models.CharField(
        'escala de talla',
        max_length=2,
        choices=EscalaTalla.choices,
        default=EscalaTalla.CO,
    )
    precio_cop = models.DecimalField(
        'precio (COP)',
        max_digits=12,
        decimal_places=0,
        validators=[MinValueValidator(Decimal('1'))],
    )
    activo = models.BooleanField('activo', default=True)
    creado = models.DateTimeField('creado', auto_now_add=True)
    actualizado = models.DateTimeField('actualizado', auto_now=True)

    class Meta:
        ordering = ['nombre', 'id']
        verbose_name = 'producto'
        verbose_name_plural = 'productos'

    def __str__(self):
        # La marca es procedencia interna: no se refleja en la representación.
        return self.nombre


class CombinacionColor(models.Model):
    """Etiqueta libre de color por producto; una sola combinación es principal.

    `nombre` no usa `ColorProducto.choices`: admite etiquetas como
    «Blanco/Azul», «Negros» o «Verde/Amarillo» (máx. 60 caracteres). Los nombres
    canónicos siguen siendo los que acepta el filtro público `?color=`.
    """

    producto = models.ForeignKey(
        Producto,
        on_delete=models.CASCADE,
        related_name='combinaciones_color',
        verbose_name='producto',
    )
    nombre = models.CharField('nombre de la combinación', max_length=60)
    es_principal = models.BooleanField('¿combinación principal?', default=False)
    orden = models.PositiveSmallIntegerField('orden', default=0)

    class Meta:
        ordering = ['-es_principal', 'orden', 'id']
        verbose_name = 'combinación de color'
        verbose_name_plural = 'combinaciones de color'
        constraints = [
            UniqueConstraint(
                fields=['producto'],
                condition=Q(es_principal=True),
                name='catalog_combinacion_principal_unica',
            ),
            UniqueConstraint(
                Concat(
                    Cast('producto_id', output_field=CharField()),
                    Value(':'),
                    Lower('nombre'),
                ),
                name='catalog_combinacion_nombre_unica_producto',
            ),
        ]

    def __str__(self):
        return f'{self.producto.nombre} — {self.nombre}'

    def clean(self):
        super().clean()
        nombre = ' '.join((self.nombre or '').strip().split())
        if not nombre:
            raise ValidationError(
                {'nombre': 'Escribe el nombre de la combinación de color.'}
            )
        if len(nombre) > 60:
            raise ValidationError(
                {'nombre': 'La combinación no puede superar los 60 caracteres.'}
            )
        self.nombre = nombre

        if self.producto_id is None:
            return
        repetida = CombinacionColor.objects.filter(
            producto_id=self.producto_id, nombre__iexact=nombre
        )
        if self.pk:
            repetida = repetida.exclude(pk=self.pk)
        if repetida.exists():
            raise ValidationError(
                {'nombre': 'Esta combinación de color ya existe para el producto.'}
            )

        principales = CombinacionColor.objects.filter(
            producto_id=self.producto_id, es_principal=True
        )
        if self.pk:
            principales = principales.exclude(pk=self.pk)
        if self.es_principal and principales.exists():
            raise ValidationError(
                {'es_principal': 'Este producto ya tiene una combinación principal.'}
            )
        if not self.es_principal and not principales.exists():
            raise ValidationError(
                {'es_principal': 'Debe quedar una combinación principal por producto.'}
            )


class VarianteTalla(models.Model):
    producto = models.ForeignKey(
        Producto,
        on_delete=models.CASCADE,
        related_name='variantes',
        verbose_name='producto',
    )
    talla = models.CharField('talla', max_length=20)
    # `activo` controla solo la visibilidad de la talla, nunca disponibilidad.
    activo = models.BooleanField('visible en el catálogo', default=True)

    class Meta:
        ordering = ['talla']
        unique_together = (('producto', 'talla'),)
        verbose_name = 'variante de talla'
        verbose_name_plural = 'variantes de talla'

    def __str__(self):
        return f'{self.producto.nombre} — talla {self.talla}'


class Imagen(models.Model):
    producto = models.ForeignKey(
        Producto,
        on_delete=models.CASCADE,
        related_name='imagenes',
        verbose_name='producto',
    )
    combinacion = models.ForeignKey(
        CombinacionColor,
        on_delete=models.CASCADE,
        related_name='imagenes',
        verbose_name='combinación de color',
        null=True,
        blank=True,
    )
    archivo = models.ImageField('archivo', upload_to='catalog/productos/')
    texto_alternativo = models.CharField('texto alternativo', max_length=200)
    orden = models.PositiveIntegerField('orden', default=0)
    # Principal DENTRO de la combinación; `combinacion=null` solo se usa como
    # rescate de lectura de filas legacy, nunca en el admin nuevo.
    es_principal = models.BooleanField('¿imagen principal?', default=False)

    class Meta:
        ordering = ['orden', 'id']
        verbose_name = 'imagen'
        verbose_name_plural = 'imágenes'
        constraints = [
            UniqueConstraint(
                fields=['combinacion'],
                condition=Q(es_principal=True),
                name='catalog_imagen_principal_por_combinacion',
            ),
        ]

    def __str__(self):
        return f'{self.producto.nombre} — {self.texto_alternativo}'

    def clean(self):
        super().clean()
        if self.combinacion_id and self.producto_id:
            if self.combinacion.producto_id != self.producto_id:
                raise ValidationError(
                    {'combinacion': 'La combinación debe pertenecer al mismo producto.'}
                )
        if not self.es_principal or self.producto_id is None:
            return
        if self.combinacion_id:
            principales = Imagen.objects.filter(
                combinacion_id=self.combinacion_id, es_principal=True
            )
        else:
            # Rescate de lectura: imágenes antiguas sin combinación asignada.
            principales = Imagen.objects.filter(
                producto_id=self.producto_id, combinacion__isnull=True, es_principal=True
            )
        if self.pk:
            principales = principales.exclude(pk=self.pk)
        if principales.exists():
            raise ValidationError(
                {'es_principal': 'Esta combinación ya tiene una imagen principal.'}
            )
