from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.urls import include, path

from instituicoes.views import InstituicaoView, InstituicoesView
from municipios.views import MunicipiosAtivosView

api = [
    path("", include("contas.urls")),
    path("", include("caes.urls")),
    path("", include("adocoes.urls")),
    path("", include("acompanhamentos.urls")),
    path("", include("denuncias.urls")),
    path("municipios/", MunicipiosAtivosView.as_view()),
    path("instituicoes/", InstituicoesView.as_view()),
    path("instituicoes/<int:pk>/", InstituicaoView.as_view()),
]

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/", include(api)),
]

# Em desenvolvimento o Django serve /media/ (só o armazenamento PÚBLICO: fotos dos cães).
# Em produção quem serve é o proxy reverso. A pasta privada nunca é servida assim.
if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
