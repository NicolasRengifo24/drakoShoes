from django.urls import include, path
from rest_framework.routers import DefaultRouter

from . import admin_api, views

app_name = 'catalog'

# Rutas públicas (solo lectura), sin cambios.
router = DefaultRouter()
router.register('products', views.ProductoViewSet, basename='producto')
router.register('product-types', views.TipoProductoViewSet, basename='tipoproducto')

# Panel React: se monta bajo /api/ desde backend/urls.py → /api/admin/...
admin_router = DefaultRouter()
admin_router.register(
    'tipos-producto', admin_api.TipoProductoAdminViewSet, basename='admin-tipo'
)
admin_router.register(
    'productos', admin_api.ProductoAdminViewSet, basename='admin-producto'
)
admin_router.register(
    'combinaciones',
    admin_api.CombinacionColorAdminViewSet,
    basename='admin-combinacion',
)
admin_router.register(
    'variantes', admin_api.VarianteTallaAdminViewSet, basename='admin-variante'
)
admin_router.register(
    'imagenes', admin_api.ImagenAdminViewSet, basename='admin-imagen'
)
admin_router.register('marcas', admin_api.MarcaAdminViewSet, basename='admin-marca')

urlpatterns = [
    path('admin/csrf/', admin_api.AdminCsrfView.as_view(), name='admin-csrf'),
    path('admin/login/', admin_api.AdminLoginView.as_view(), name='admin-login'),
    path('admin/logout/', admin_api.AdminLogoutView.as_view(), name='admin-logout'),
    path('admin/me/', admin_api.AdminMeView.as_view(), name='admin-me'),
    path('admin/', include(admin_router.urls)),
    path('product-tallas/', views.TallasDisponiblesView.as_view(), name='producto-tallas'),
    path('', include(router.urls)),
]
