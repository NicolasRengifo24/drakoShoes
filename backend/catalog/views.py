from decimal import Decimal, InvalidOperation

from rest_framework import viewsets
from rest_framework.exceptions import ValidationError
from rest_framework.pagination import PageNumberPagination
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import EstiloProducto, Producto, TipoProducto, VarianteTalla
from .serializers import (
    ProductoDetailSerializer,
    ProductoListSerializer,
    TipoProductoSerializer,
)


class ProductoPagination(PageNumberPagination):
    page_size = 12


def _precio_param(query_params, nombre):
    valor = (query_params.get(nombre) or '').strip()
    if not valor:
        return None
    try:
        precio = Decimal(valor)
    except (InvalidOperation, ValueError):
        raise ValidationError({nombre: 'Debe ser un número válido.'})
    if not precio.is_finite():
        raise ValidationError({nombre: 'Debe ser un número finito.'})
    return precio


class ProductoViewSet(viewsets.ReadOnlyModelViewSet):
    """Solo lectura pública; la escritura se realiza en el panel admin React.

    Hito A: `?color=` filtra por combinaciones derivadas; sin stock/disponible.
    """

    serializer_class = ProductoListSerializer
    pagination_class = ProductoPagination
    authentication_classes = []
    permission_classes = [AllowAny]
    lookup_field = 'slug'
    lookup_url_kwarg = 'slug'

    def get_queryset(self):
        queryset = Producto.objects.filter(activo=True).order_by('nombre', 'id')
        params = self.request.query_params

        genero = (params.get('genero') or '').strip()
        if genero:
            queryset = queryset.filter(genero__iexact=genero)

        talla = (params.get('talla') or '').strip()
        if talla:
            queryset = queryset.filter(
                variantes__talla__iexact=talla, variantes__activo=True
            ).distinct()

        tipo = (params.get('tipo') or '').strip()
        if tipo:
            queryset = queryset.filter(tipo_producto__slug__iexact=tipo)

        color = (params.get('color') or '').strip()
        if color:
            queryset = queryset.filter(
                combinaciones_color__nombre__iexact=color
            ).distinct()

        estilo = (params.get('estilo') or '').strip().upper()
        if estilo:
            if estilo not in EstiloProducto.values:
                raise ValidationError(
                    {'estilo': 'Debe ser CASUAL o DEPORTIVO.'}
                )
            queryset = queryset.filter(estilo=estilo)

        minimo = _precio_param(params, 'min_price')
        if minimo is not None:
            queryset = queryset.filter(precio_cop__gte=minimo)

        maximo = _precio_param(params, 'max_price')
        if maximo is not None:
            queryset = queryset.filter(precio_cop__lte=maximo)

        return queryset.select_related('tipo_producto').prefetch_related(
            'imagenes', 'variantes', 'combinaciones_color', 'combinaciones_color__imagenes'
        )

    def get_serializer_class(self):
        if self.action == 'retrieve':
            return ProductoDetailSerializer
        return ProductoListSerializer


class TipoProductoViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = TipoProductoSerializer
    pagination_class = ProductoPagination
    authentication_classes = []
    permission_classes = [AllowAny]
    queryset = TipoProducto.objects.all().order_by('nombre')


class TallasDisponiblesView(APIView):
    authentication_classes = []
    permission_classes = [AllowAny]

    def get(self, request):
        tallas = (
            VarianteTalla.objects.filter(activo=True, producto__activo=True)
            .values_list('talla', flat=True)
            .order_by('talla')
            .distinct()
        )
        resultado = []
        vistas = set()
        for valor in tallas:
            normalizada = ' '.join(valor.split())
            if not normalizada:
                continue
            clave = normalizada.casefold()
            if clave in vistas:
                continue
            vistas.add(clave)
            resultado.append(normalizada)
        return Response({'tallas': resultado})
