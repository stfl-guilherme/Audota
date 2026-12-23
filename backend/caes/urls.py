from rest_framework.routers import SimpleRouter

from . import views

router = SimpleRouter()
router.register("caes", views.CaesPublicosViewSet, basename="caes")
router.register("instituicao/caes", views.CaesInstituicaoViewSet, basename="instituicao-caes")
router.register("instituicao/fotos", views.FotosInstituicaoViewSet, basename="instituicao-fotos")
urlpatterns = router.urls
