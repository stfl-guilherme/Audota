from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("pedidos", views.PedidosViewSet, basename="pedidos")
urlpatterns = router.urls + [path("relatorios/adocoes/", views.RelatorioAdocoesView.as_view())]
