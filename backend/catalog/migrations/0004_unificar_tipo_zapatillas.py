# Unifica tipos duplicados de "Zapatillas"/"Zapatatillas" heredados de datos anteriores.

from django.db import migrations
from django.db.models import Q


def unificar_tipo_zapatillas(apps, schema_editor):
    TipoProducto = apps.get_model('catalog', 'TipoProducto')
    Producto = apps.get_model('catalog', 'Producto')

    canonico, _ = TipoProducto.objects.get_or_create(
        slug='zapatillas', defaults={'nombre': 'Zapatillas'}
    )
    heredados = (
        TipoProducto.objects.filter(
            Q(nombre__iexact='Zapatillas')
            | Q(nombre__iexact='Zapatatillas')
            | Q(slug__iexact='zapatillas')
            | Q(slug__iexact='zapatatillas')
        )
        .exclude(pk=canonico.pk)
    )
    for tipo in heredados:
        Producto.objects.filter(tipo_producto=tipo).update(tipo_producto=canonico)
        tipo.delete()


def noop(apps, schema_editor):
    # No recrar tipos borrados: podrían existir productos protegidos por FK.
    pass


class Migration(migrations.Migration):
    dependencies = [
        ('catalog', '0003_seed_tipo_zapatillas'),
    ]

    operations = [
        migrations.RunPython(unificar_tipo_zapatillas, noop),
    ]
