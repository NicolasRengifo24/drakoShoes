import tempfile
from io import BytesIO

from django.core.files.uploadedfile import SimpleUploadedFile
from PIL import Image

# Storage local temporal: los tests no dependen de R2 ni de credenciales.
MEDIA_TEMP = tempfile.mkdtemp(prefix='drako-catalog-tests-')
LOCAL_STORAGES = {
    'default': {'BACKEND': 'django.core.files.storage.FileSystemStorage'},
    'staticfiles': {
        'BACKEND': 'django.contrib.staticfiles.storage.StaticFilesStorage'
    },
}


def imagen_upload(nombre='imagen.jpg'):
    buffer = BytesIO()
    Image.new('RGB', (8, 8), (180, 40, 90)).save(buffer, format='JPEG')
    return SimpleUploadedFile(nombre, buffer.getvalue(), content_type='image/jpeg')
