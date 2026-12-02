"""Serializers del panel administrativo.

No reutilizan los serializers públicos como clases: aquí se exponen los campos
de escritura del modelo, incluido `activo` de la variante (mostrar/ocultar talla),
sin stock ni estado de disponibilidad. Solo se comparten los helpers de derivación
de portada/URL para que la regla sea idéntica. Las reglas de negocio se reutilizan
desde los `clean()` de los modelos mediante `full_clean()`.
"""

from django.utils.text import slugify
from rest_framework import serializers

from .models import (
    CombinacionColor,
    Imagen,
    Marca,
    Producto,
    TipoProducto,
    VarianteTalla,
)
# Misma derivación que la API pública; el admin solo la expone para lectura.
from .serializers import _principal_o_primera, _url_absoluta


class _ValidacionModeloMixin:
    """Aplica las reglas `clean()` del modelo también en la API admin.

    DRF valida tipos, choices y unicidad simple por campo; `full_clean()`
    añade las reglas declaradas en los modelos (colores, imagen principal,
    extensión/tamaño del logo). Se excluyen los campos que DRF ya valida.
    """

    campos_excluidos = ()

    def validate(self, attrs):
        instancia = self.instance
        if instancia is None:
            instancia = self.Meta.model()
        for nombre, valor in attrs.items():
            setattr(instancia, nombre, valor)
        instancia.full_clean(exclude=list(self.campos_excluidos))
        return attrs


class TipoProductoAdminSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoProducto
        fields = ['id', 'nombre', 'slug']


class MarcaAdminSerializer(_ValidacionModeloMixin, serializers.ModelSerializer):
    logo_url = serializers.SerializerMethodField()

    class Meta:
        model = Marca
        fields = ['id', 'nombre', 'slug', 'logo', 'logo_url']

    def get_logo_url(self, obj):
        if not obj.logo:
            return None
        url = obj.logo.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request is not None else url


class CombinacionColorAdminSerializer(serializers.ModelSerializer):
    """CRUD de combinaciones; la principal se reasigna en el servidor.

    No se usa `_ValidacionModeloMixin`: `full_clean()` incluiría la constraint
    condicional de principal antes de que la API pueda demover la anterior.
    Aquí se validan nombre, duplicado y «siempre queda una», y la promoción se
    hace en `create()`/`update()` con dos escrituras ordenadas.
    """

    class Meta:
        model = CombinacionColor
        fields = ['id', 'producto', 'nombre', 'es_principal', 'orden']

    def get_unique_together_validators(self):
        # Las constraints son condicionales; DRF no respeta la condición y
        # bloquearía el cambio de principal antes de poder demover la anterior.
        return []

    def validate_nombre(self, valor):
        nombre = ' '.join((valor or '').strip().split())
        if not nombre:
            raise serializers.ValidationError('Escribe el nombre de la combinación.')
        if len(nombre) > 60:
            raise serializers.ValidationError(
                'La combinación no puede superar los 60 caracteres.'
            )
        return nombre

    def validate(self, attrs):
        producto = attrs.get('producto')
        if producto is None and self.instance is not None:
            producto = self.instance.producto
        nombre = attrs.get('nombre')
        if producto is not None and nombre:
            repetida = CombinacionColor.objects.filter(
                producto=producto, nombre__iexact=nombre
            )
            if self.instance:
                repetida = repetida.exclude(pk=self.instance.pk)
            if repetida.exists():
                raise serializers.ValidationError(
                    {'nombre': 'Esta combinación de color ya existe para el producto.'}
                )
        if producto is None:
            return attrs
        es_principal = attrs.get(
            'es_principal',
            getattr(self.instance, 'es_principal', False) if self.instance else False,
        )
        otras_principales = CombinacionColor.objects.filter(
            producto=producto, es_principal=True
        )
        if self.instance:
            otras_principales = otras_principales.exclude(pk=self.instance.pk)
        if not es_principal and not otras_principales.exists():
            raise serializers.ValidationError(
                {'es_principal': 'Debe quedar una combinación principal por producto.'}
            )
        return attrs

    def create(self, validated_data):
        if validated_data.get('es_principal'):
            CombinacionColor.objects.filter(
                producto=validated_data['producto'], es_principal=True
            ).update(es_principal=False)
        return super().create(validated_data)

    def update(self, instance, validated_data):
        if validated_data.get('es_principal'):
            CombinacionColor.objects.filter(
                producto=validated_data.get('producto', instance.producto),
                es_principal=True,
            ).exclude(pk=instance.pk).update(es_principal=False)
        return super().update(instance, validated_data)


class ProductoAdminSerializer(_ValidacionModeloMixin, serializers.ModelSerializer):
    campos_excluidos = ('slug', 'marca')

    # Uso INTERNO del panel: la marca es procedencia, no dato público.
    # `marca`/`marca_logo` son solo lectura; la escritura usa `marca_slug`.
    marca = serializers.CharField(source='marca.nombre', read_only=True)
    marca_slug = serializers.SlugRelatedField(
        source='marca',
        slug_field='slug',
        queryset=Marca.objects.all(),
        required=False,
        allow_null=True,
    )
    marca_logo = serializers.SerializerMethodField()
    imagen_principal = serializers.SerializerMethodField()
    combinaciones = CombinacionColorAdminSerializer(
        source='combinaciones_color', many=True, read_only=True
    )

    class Meta:
        model = Producto
        fields = [
            'id',
            'tipo_producto',
            'nombre',
            'marca',
            'marca_slug',
            'marca_logo',
            'slug',
            'imagen_principal',
            'descripcion',
            'genero',
            'estilo',
            'escala_talla',
            'precio_cop',
            'combinaciones',
            'activo',
            'creado',
            'actualizado',
        ]
        read_only_fields = ['creado', 'actualizado']
        extra_kwargs = {'slug': {'required': False, 'allow_blank': True, 'validators': []}}

    def get_marca_logo(self, obj):
        if not obj.marca_id or not obj.marca.logo:
            return None
        url = obj.marca.logo.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request is not None else url

    def get_imagen_principal(self, obj):
        principal = next(
            (c for c in obj.combinaciones_color.all() if c.es_principal), None
        )
        if principal is not None:
            imagen = _principal_o_primera(list(principal.imagenes.all()))
            if imagen is not None:
                return _url_absoluta(imagen.archivo, self.context)
            # Rescate: imágenes antiguas con `combinacion=null`.
            imagenes = [
                img for img in obj.imagenes.all() if img.combinacion_id is None
            ]
        else:
            imagenes = list(obj.imagenes.all())
        imagen = _principal_o_primera(imagenes)
        return _url_absoluta(imagen.archivo, self.context) if imagen else None

    def _slug_unico(self, base, instancia=None):
        base = (base or '')[:200].strip('-') or 'producto'
        slug = base
        sufijo = 2
        qs = Producto.objects.all()
        if instancia and instancia.pk:
            qs = qs.exclude(pk=instancia.pk)
        while qs.filter(slug=slug).exists():
            cola = f'-{sufijo}'
            slug = f'{base[: 200 - len(cola)].rstrip("-")}{cola}'
            sufijo += 1
        return slug

    def validate(self, attrs):
        instancia = self.instance
        nombre = attrs.get('nombre', instancia.nombre if instancia else '')
        if instancia is None:
            # Alta: slug autogenerado desde nombre; marca interna determinística.
            slug_enviado = str(attrs.get('slug') or '').strip()
            if slug_enviado:
                attrs['slug'] = self._slug_unico(slug_enviado)
            else:
                attrs['slug'] = self._slug_unico(slugify(nombre))
            if not attrs.get('marca'):
                marca = Marca.objects.order_by('id').first()
                if marca is None:
                    raise serializers.ValidationError(
                        {
                            'marca_slug': (
                                'No hay procedencias internas configuradas. '
                                'Crea o importa al menos una marca interna antes de crear productos.'
                            )
                        }
                    )
                attrs['marca'] = marca
        else:
            # Edición: conserva marca y slug existente; no se regenera desde nombre.
            if not attrs.get('marca'):
                attrs['marca'] = instancia.marca
            if 'slug' in attrs:
                slug_enviado = str(attrs.get('slug') or '').strip()
                if slug_enviado:
                    attrs['slug'] = self._slug_unico(slug_enviado, instancia=instancia)
                elif instancia.slug:
                    attrs['slug'] = instancia.slug
                else:
                    attrs['slug'] = self._slug_unico(slugify(nombre), instancia=instancia)
            else:
                attrs['slug'] = instancia.slug or self._slug_unico(
                    slugify(nombre), instancia=instancia
                )
        return super().validate(attrs)


class VarianteTallaAdminSerializer(serializers.ModelSerializer):
    """`activo` significa mostrar/ocultar la talla en el catálogo."""

    class Meta:
        model = VarianteTalla
        fields = ['id', 'producto', 'talla', 'activo']


class ImagenAdminSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()
    # El admin nuevo exige combinación. Las filas legacy con `null` solo se
    # pueden leer/parchear; no se pueden crear sin combinación.
    combinacion = serializers.PrimaryKeyRelatedField(
        queryset=CombinacionColor.objects.all(), required=True
    )

    class Meta:
        model = Imagen
        fields = [
            'id',
            'producto',
            'combinacion',
            'archivo',
            'texto_alternativo',
            'orden',
            'es_principal',
            'url',
        ]

    def get_unique_together_validators(self):
        # La constraint de imagen principal es condicional; se valida abajo.
        return []

    def validate(self, attrs):
        producto = attrs.get('producto')
        if producto is None and self.instance is not None:
            producto = self.instance.producto
        combinacion = attrs.get('combinacion')
        if combinacion is None and self.instance is not None:
            combinacion = self.instance.combinacion
        if producto and combinacion and combinacion.producto_id != producto.id:
            raise serializers.ValidationError(
                {'combinacion': 'La combinación debe pertenecer al mismo producto.'}
            )
        es_principal = attrs.get(
            'es_principal',
            getattr(self.instance, 'es_principal', False) if self.instance else False,
        )
        if es_principal and combinacion is not None:
            principales = Imagen.objects.filter(
                combinacion=combinacion, es_principal=True
            )
            if self.instance:
                principales = principales.exclude(pk=self.instance.pk)
            if principales.exists():
                raise serializers.ValidationError(
                    {'es_principal': 'Esta combinación ya tiene una imagen principal.'}
                )
        return attrs

    def get_url(self, obj):
        url = obj.archivo.url
        request = self.context.get('request')
        return request.build_absolute_uri(url) if request is not None else url
