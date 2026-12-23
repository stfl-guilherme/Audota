from django.urls import path

from . import views

urlpatterns = [
    path("auth/csrf/", views.CsrfView.as_view()),
    path("auth/cadastro/", views.CadastroView.as_view()),
    path("auth/confirmar-email/", views.ConfirmarEmailView.as_view()),
    path("auth/reenviar-confirmacao/", views.ReenviarConfirmacaoView.as_view()),
    path("auth/login/", views.LoginView.as_view()),
    path("auth/logout/", views.LogoutView.as_view()),
    path("auth/eu/", views.EuView.as_view()),
    path("auth/senha/esqueci/", views.EsqueciSenhaView.as_view()),
    path("auth/senha/redefinir/", views.RedefinirSenhaView.as_view()),
    path("documentos/", views.DocumentosView.as_view()),
]
