from rest_framework import serializers

from .models import CombinacionColor, Imagen, Producto, TipoProducto, VarianteTalla


def _url_absoluta(archivo, context):
    if not archivo:
        return None
    url = archivo.url
    request = context.get('request')
    return request.build_absolute_uri(url) if request is not None else url


def _principal_o_primera(imagenes):
    principal = next((img for img in imagenes if img.es_principal), None)
    return principal or (imagenes[0] if imagenes else None)


class TipoProductoSerializer(serializers.ModelSerializer):
    class Meta:
        model = TipoProducto
        fields = ['id', 'nombre', 'slug']


class ImagenSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = Imagen
        fields = ['id', 'url', 'texto_alternativo', 'orden', 'es_principal']

    def get_url(self, obj):
        return _url_absoluta(obj.archivo, self.context)


class VarianteTallaSerializer(serializers.ModelSerializer):
    """Talla activa sin estado de disponibilidad: solo `id` y `talla`."""

    class Meta:
        model = VarianteTalla
        fields = ['id', 'talla']


class CombinacionColorListSerializer(serializers.ModelSerializer):
    class Meta:
        model = CombinacionColor
        fields = ['id', 'nombre', 'es_principal']


class CombinacionColorDetailSerializer(CombinacionColorListSerializer):
    """Combinación con sus imágenes anidadas (Hito A, solo lectura pública)."""

    imagenes = ImagenSerializer(many=True, read_only=True)

    class Meta(CombinacionColorListSerializer.Meta):
        fields = CombinacionColorListSerializer.Meta.fields + ['imagenes']


class ProductoListSerializer(serializers.ModelSerializer):
    """Contrato público: sin marcas ni color secundario.

    `color_nombre` e `imagen_principal` son alias derivados de la combinación
    principal; `imagenes[]` se mantiene plano para el detalle actual (Hito B
    migrará el selector a `combinaciones[]`).
    """

    color_nombre = serializers.SerializerMethodField()
    imagen_principal = serializers.SerializerMethodField()
    combinaciones = CombinacionColorListSerializer(
        source='combinaciones_color', many=True, read_only=True
    )
    tallas = serializers.SerializerMethodField()

    class Meta:
        model = Producto
        fields = [
            'id',
            'slug',
            'nombre',
            'genero',
            'estilo',
            'precio_cop',
            'imagen_principal',
            'color_nombre',
            'combinaciones',
            'tallas',
        ]

    @staticmethod
    def _combinacion_principal(producto):
        return next((c for c in producto.combinaciones_color.all() if c.es_principal), None)

    def get_color_nombre(self, obj):
        principal = self._combinacion_principal(obj)
        return principal.nombre if principal else ''

    def get_imagen_principal(self, obj):
        principal = self._combinacion_principal(obj)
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

    def get_tallas(self, obj):
        variantes = [v for v in obj.variantes.all() if v.activo]
        return VarianteTallaSerializer(
            variantes, many=True, read_only=True, context=self.context
        ).data


class ProductoDetailSerializer(ProductoListSerializer):
    tipo_producto = TipoProductoSerializer(read_only=True)
    combinaciones = CombinacionColorDetailSerializer(
        source='combinaciones_color', many=True, read_only=True
    )
    imagenes = ImagenSerializer(many=True, read_only=True)

    class Meta(ProductoListSerializer.Meta):
        fields = ProductoListSerializer.Meta.fields + [
            'descripcion',
            'escala_talla',
            'tipo_producto',
            'imagenes',
        ]
