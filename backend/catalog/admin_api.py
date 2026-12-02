"""API de escritura para el panel React, autenticada con sesión + CSRF.

Mismo origen que el catálogo: el navegador envía la cookie de sesión HttpOnly
y la cabecera ``X-CSRFToken`` leída de la cookie ``csrftoken``.
"""

from django.contrib.auth import authenticate, login, logout
from django.middleware.csrf import rotate_token
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import csrf_protect, ensure_csrf_cookie
from rest_framework import viewsets
from rest_framework.authentication import SessionAuthentication
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny, IsAdminUser
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import (
    CombinacionColor,
    Imagen,
    Marca,
    Producto,
    TipoProducto,
    VarianteTalla,
)
from .serializers_admin import (
    CombinacionColorAdminSerializer,
    ImagenAdminSerializer,
    MarcaAdminSerializer,
    ProductoAdminSerializer,
    TipoProductoAdminSerializer,
    VarianteTallaAdminSerializer,
)


def _datos_usuario(usuario):
    return {
        'id': usuario.id,
        'username': usuario.username,
        'is_staff': usuario.is_staff,
    }


@method_decorator(ensure_csrf_cookie, name='dispatch')
class AdminCsrfView(APIView):
    """Entrega la cookie `csrftoken` al cargar el panel."""

    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]

    def get(self, request):
        return Response({'ok': True})


@method_decorator(csrf_protect, name='dispatch')
class AdminLoginView(APIView):
    """Login anónimo: DRF exime CSRF en `as_view()`, así que se fuerza aquí."""

    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]

    def post(self, request):
        username = (request.data.get('username') or '').strip()
        password = request.data.get('password') or ''
        usuario = authenticate(request, username=username, password=password)
        if usuario is None or not usuario.is_active:
            return Response(
                {'detail': 'Usuario o contraseña incorrectos.'}, status=401
            )
        login(request, usuario)
        # La sesión ya se rota en login(): rotar también el token evita reutilizar
        # el CSRF token que se usó para autenticarse.
        rotate_token(request)
        return Response(_datos_usuario(usuario))


class AdminLogoutView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [AllowAny]

    def post(self, request):
        logout(request)
        rotate_token(request)
        return Response(status=204)


class AdminMeView(APIView):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAdminUser]

    def get(self, request):
        return Response(_datos_usuario(request.user))


class _AdminViewSet(viewsets.ModelViewSet):
    authentication_classes = [SessionAuthentication]
    permission_classes = [IsAdminUser]


class TipoProductoAdminViewSet(_AdminViewSet):
    serializer_class = TipoProductoAdminSerializer
    queryset = TipoProducto.objects.all()


class ProductoAdminViewSet(_AdminViewSet):
    serializer_class = ProductoAdminSerializer
    # `marca_slug` se conserva aquí solo como procedencia interna del panel;
    # nunca se publica en la API ni en la UI del catálogo.
    queryset = Producto.objects.select_related('tipo_producto', 'marca').prefetch_related(
        'combinaciones_color__imagenes', 'imagenes'
    )


class MarcaAdminViewSet(_AdminViewSet):
    serializer_class = MarcaAdminSerializer
    queryset = Marca.objects.all()


def _filtro_entero(queryset, request, parametro, campo):
    valor = (request.query_params.get(parametro) or '').strip()
    if not valor:
        return queryset
    if not valor.isdigit():
        raise ValidationError({parametro: 'Debe ser un identificador numérico.'})
    return queryset.filter(**{campo: int(valor)})


def _filtro_producto(queryset, request):
    return _filtro_entero(queryset, request, 'producto', 'producto_id')


class CombinacionColorAdminViewSet(_AdminViewSet):
    serializer_class = CombinacionColorAdminSerializer

    def get_queryset(self):
        queryset = CombinacionColor.objects.select_related('producto')
        return _filtro_producto(queryset, self.request)

    def perform_destroy(self, instance):
        principales = CombinacionColor.objects.filter(
            producto_id=instance.producto_id, es_principal=True
        )
        if instance.es_principal and principales.count() <= 1:
            raise ValidationError(
                {'detail': 'No se puede quitar la única combinación principal.'}
            )
        instance.delete()


class VarianteTallaAdminViewSet(_AdminViewSet):
    serializer_class = VarianteTallaAdminSerializer

    def get_queryset(self):
        queryset = VarianteTalla.objects.select_related('producto')
        return _filtro_producto(queryset, self.request)


class ImagenAdminViewSet(_AdminViewSet):
    serializer_class = ImagenAdminSerializer

    def get_queryset(self):
        queryset = Imagen.objects.select_related('producto', 'combinacion')
        queryset = _filtro_producto(queryset, self.request)
        return _filtro_entero(queryset, self.request, 'combinacion', 'combinacion_id')
