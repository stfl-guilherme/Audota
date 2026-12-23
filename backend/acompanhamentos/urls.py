from django.urls import path

from . import views

urlpatterns = [
    path("acompanhamentos/", views.MarcosView.as_view()),
    path("acompanhamentos/<int:pk>/entregar/", views.EntregarView.as_view()),
    path("acompanhamentos/midias/<int:pk>/arquivo/", views.MidiaArquivoView.as_view()),
]
