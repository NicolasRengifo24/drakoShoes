"""Reaplica la unificación corregida en entornos que ya ejecutaron 0004.

La migración 0004 se modificó para reconocer `Zapatatillas` en nombre o slug,
pero Django no la vuelve a ejecutar donde ya está registrada como aplicada.
Este paso de datos es idempotente y no cambia el esquema.
"""

import importlib

from django.db import migrations

_unificar = importlib.import_module(
    'backend.catalog.migrations.0004_unificar_tipo_zapatillas'
).unificar_tipo_zapatillas


def unificar_tipo_zapatillas_typo(apps, schema_editor):
    _unificar(apps, schema_editor)


class Migration(migrations.Migration):
    dependencies = [
        ('catalog', '0004_unificar_tipo_zapatillas'),
    ]

    operations = [
        migrations.RunPython(
            unificar_tipo_zapatillas_typo,
            migrations.RunPython.noop,
        ),
    ]
