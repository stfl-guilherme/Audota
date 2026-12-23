from django.urls import path
from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("denuncias", views.DenunciasViewSet, basename="denuncias")
urlpatterns = [path("denuncias/fotos/<int:pk>/arquivo/", views.FotoDenunciaView.as_view())] + router.urls
