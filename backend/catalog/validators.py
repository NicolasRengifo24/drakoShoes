"""Validadores reutilizables por modelos y migraciones."""

from django.core.exceptions import ValidationError

MAX_LOGO_BYTES = 2 * 1024 * 1024


def validar_tamano_logo(archivo):
    """Tamaño razonable para logos (SVG o raster)."""
    if archivo.size > MAX_LOGO_BYTES:
        raise ValidationError('El logo no puede superar los 2 MB.')
