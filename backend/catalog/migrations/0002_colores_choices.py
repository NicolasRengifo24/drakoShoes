# Generada para el Hito 3.1: colores canónicos y marcas como FK.

import django.core.validators
import django.db.models.deletion
from django.db import migrations, models
from django.utils.text import slugify

from backend.catalog.validators import validar_tamano_logo


def conservar_marcas(apps, schema_editor):
    """Convierte el texto `marca` existente en FK sin inventar marcas fijas.

    No es un seed: solo crea registros a partir de los valores ya persistidos
    para no perder información al cambiar CharField por ForeignKey.
    """
    Marca = apps.get_model('catalog', 'Marca')
    Producto = apps.get_model('catalog', 'Producto')
    for producto in Producto.objects.exclude(marca_texto=''):
        nombre = producto.marca_texto.strip()
        if not nombre:
            continue
        slug = slugify(nombre) or 'marca'
        marca, _ = Marca.objects.get_or_create(
            slug=slug, defaults={'nombre': nombre}
        )
        producto.marca = marca
        producto.save(update_fields=['marca'])


def restaurar_marcas_texto(apps, schema_editor):
    """Paso previo al reverso del AddField: vuelve a llenar `marca_texto`."""
    Producto = apps.get_model('catalog', 'Producto')
    for producto in Producto.objects.all().iterator():
        producto.marca_texto = producto.marca.nombre
        producto.save(update_fields=['marca_texto'])


class Migration(migrations.Migration):
    dependencies = [
        ('catalog', '0001_initial'),
    ]

    operations = [
        migrations.CreateModel(
            name='Marca',
            fields=[
                ('id', models.BigAutoField(auto_created=True, primary_key=True, serialize=False, verbose_name='ID')),
                ('nombre', models.CharField(max_length=100, verbose_name='nombre')),
                ('slug', models.SlugField(max_length=100, unique=True, verbose_name='slug')),
                ('logo', models.FileField(blank=True, upload_to='catalog/marcas/', validators=[django.core.validators.FileExtensionValidator(allowed_extensions=['svg', 'png', 'webp', 'jpg', 'jpeg']), validar_tamano_logo], verbose_name='logo')),
            ],
            options={
                'verbose_name': 'marca',
                'verbose_name_plural': 'marcas',
                'ordering': ['nombre'],
            },
        ),
        migrations.RenameField(
            model_name='producto',
            old_name='marca',
            new_name='marca_texto',
        ),
        migrations.AddField(
            model_name='producto',
            name='marca',
            field=models.ForeignKey(null=True, on_delete=django.db.models.deletion.PROTECT, related_name='productos', to='catalog.marca', verbose_name='marca'),
        ),
        migrations.RunPython(conservar_marcas, restaurar_marcas_texto),
        migrations.RemoveField(
            model_name='producto',
            name='marca_texto',
        ),
        migrations.AlterField(
            model_name='producto',
            name='marca',
            field=models.ForeignKey(on_delete=django.db.models.deletion.PROTECT, related_name='productos', to='catalog.marca', verbose_name='marca'),
        ),
        migrations.RemoveField(
            model_name='producto',
            name='color_hex',
        ),
        migrations.AlterField(
            model_name='producto',
            name='color_nombre',
            field=models.CharField(choices=[('Negro', 'Negro'), ('Morado', 'Morado'), ('Canela', 'Canela'), ('Beige', 'Beige'), ('Blanco', 'Blanco'), ('Rosa', 'Rosa'), ('Teal', 'Teal')], max_length=100, verbose_name='nombre del color'),
        ),
        migrations.AddField(
            model_name='producto',
            name='color_secundario',
            field=models.CharField(blank=True, choices=[('Negro', 'Negro'), ('Morado', 'Morado'), ('Canela', 'Canela'), ('Beige', 'Beige'), ('Blanco', 'Blanco'), ('Rosa', 'Rosa'), ('Teal', 'Teal')], max_length=100, verbose_name='color secundario'),
        ),
    ]
