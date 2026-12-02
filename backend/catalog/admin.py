from django.contrib import admin

from .models import (
    CombinacionColor,
    Imagen,
    Marca,
    Producto,
    TipoProducto,
    VarianteTalla,
)


@admin.register(Marca)
class MarcaAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'slug', 'logo')
    search_fields = ('nombre', 'slug')
    prepopulated_fields = {'slug': ('nombre',)}


@admin.register(TipoProducto)
class TipoProductoAdmin(admin.ModelAdmin):
    list_display = ('nombre', 'slug')
    list_filter = ('nombre',)
    search_fields = ('nombre', 'slug')
    prepopulated_fields = {'slug': ('nombre',)}


@admin.register(Producto)
class ProductoAdmin(admin.ModelAdmin):
    list_display = (
        'nombre',
        'procedencia',
        'tipo_producto',
        'genero',
        'estilo',
        'precio_cop',
        'activo',
    )
    list_filter = ('activo', 'genero', 'estilo', 'escala_talla', 'tipo_producto')
    search_fields = (
        'nombre', 'marca__nombre', 'marca__slug', 'slug',
        'combinaciones_color__nombre',
    )
    prepopulated_fields = {'slug': ('nombre',)}
    readonly_fields = ('creado', 'actualizado')

    @admin.display(description='Procedencia (interno)', ordering='marca__nombre')
    def procedencia(self, obj):
        return obj.marca.nombre if obj.marca_id else '—'


@admin.register(CombinacionColor)
class CombinacionColorAdmin(admin.ModelAdmin):
    """Las combinaciones se gestionan aquí o en `/api/admin/combinaciones/`.

    El producto ya no guarda colores: no hay doble fuente de verdad.
    """

    list_display = ('producto', 'nombre', 'es_principal', 'orden')
    list_filter = ('es_principal', 'producto__tipo_producto')
    search_fields = ('nombre', 'producto__nombre', 'producto__slug')

    def save_model(self, request, obj, form, change):
        if obj.es_principal:
            CombinacionColor.objects.filter(
                producto=obj.producto, es_principal=True
            ).exclude(pk=obj.pk).update(es_principal=False)
        super().save_model(request, obj, form, change)


@admin.register(VarianteTalla)
class VarianteTallaAdmin(admin.ModelAdmin):
    # `activo` se muestra con su verbose_name de visibilidad del modelo.
    list_display = ('producto', 'talla', 'activo')
    list_filter = ('activo', 'producto__tipo_producto')
    search_fields = ('talla', 'producto__nombre', 'producto__marca__nombre')


@admin.register(Imagen)
class ImagenAdmin(admin.ModelAdmin):
    list_display = (
        'producto', 'combinacion', 'texto_alternativo', 'orden', 'es_principal'
    )
    list_filter = ('es_principal', 'producto__tipo_producto', 'combinacion')
    search_fields = ('texto_alternativo', 'producto__nombre')
