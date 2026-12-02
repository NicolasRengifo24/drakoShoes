# Seed único del catálogo: el tipo base, sin marcas ni productos.

from django.db import migrations


def sembrar_tipo_zapatillas(apps, schema_editor):
    TipoProducto = apps.get_model('catalog', 'TipoProducto')
    TipoProducto.objects.get_or_create(
        slug='zapatillas', defaults={'nombre': 'Zapatillas'}
    )


def noop(apps, schema_editor):
    # No borrar tipos: puede haber productos protegidos por FK (PROTECT).
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('catalog', '0002_colores_choices'),
    ]

    operations = [
        migrations.RunPython(sembrar_tipo_zapatillas, noop),
    ]
