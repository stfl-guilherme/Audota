import logging

from django.contrib.auth import authenticate, login, logout
from django.contrib.auth.password_validation import validate_password
from django.contrib.auth.tokens import default_token_generator
from django.core import signing
from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.utils import timezone
from django.utils.decorators import method_decorator
from django.utils.encoding import force_bytes, force_str
from django.utils.http import urlsafe_base64_decode, urlsafe_base64_encode
from django.views.decorators.csrf import ensure_csrf_cookie
from rest_framework import status
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from core.emails import enviar_email, link_frontend
from core.utils import ip_da_requisicao
from core.views import ApiComCsrf

from .documentos import VERSOES
from .models import Consentimento, Usuario
from .serializers import CadastroSerializer, EuSerializer, LoginSerializer, RedefinirSenhaSerializer
from .tokens import gerar_token, ler_token

log = logging.getLogger("audota")


def enviar_confirmacao(usuario):
    link = link_frontend(f"confirmar-email?token={gerar_token(usuario)}")
    enviar_email(
        "Confirme seu e-mail",
        f"Olá, {usuario.nome}!\n\nPara ativar sua conta no Audota, abra o link abaixo:\n{link}\n\n"
        "Se não foi você que criou a conta, ignore esta mensagem.",
        [usuario.email],
    )


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfView(APIView):
    """O front chama isto ao abrir: o Django devolve o cookie csrftoken para as próximas requisições."""

    permission_classes = [AllowAny]

    def get(self, request):
        return Response({"detail": "ok"})


class DocumentosView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        return Response(VERSOES)


class CadastroView(ApiComCsrf):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "cadastro"

    @transaction.atomic
    def post(self, request):
        s = CadastroSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = s.validated_data
        usuario = Usuario.objects.create_user(
            email=d["email"], password=d["senha"], nome=d["nome"].strip(), cpf=d["cpf"],
            telefone=d["telefone"], papel=Usuario.Papel.CIDADAO,
        )
        ip = ip_da_requisicao(request)
        Consentimento.objects.create(usuario=usuario, documento="termos_uso", versao=d["aceite_termos_uso"],
                                     contexto="cadastro", ip=ip)
        Consentimento.objects.create(usuario=usuario, documento="politica_privacidade",
                                     versao=d["aceite_politica_privacidade"], contexto="cadastro", ip=ip)
        enviar_confirmacao(usuario)
        return Response({"detail": "Conta criada. Enviamos um link de confirmação para o seu e-mail."},
                        status=status.HTTP_201_CREATED)


class ConfirmarEmailView(ApiComCsrf):
    permission_classes = [AllowAny]

    def post(self, request):
        try:
            dados = ler_token(str(request.data.get("token", "")))
            usuario = Usuario.objects.get(pk=dados["u"], email=dados["e"])
        except (signing.BadSignature, Usuario.DoesNotExist, KeyError, TypeError):
            return Response({"detail": "Link de confirmação inválido ou vencido. Peça um novo."},
                            status=status.HTTP_400_BAD_REQUEST)
        if not usuario.email_confirmado_em:
            usuario.email_confirmado_em = timezone.now()
            # Nível "fraco" = e-mail confirmado + CPF válido + telefone (os dois últimos já
            # foram validados no cadastro). Não rebaixa quem já tem nível maior (gov.br, no futuro).
            if usuario.papel == Usuario.Papel.CIDADAO and usuario.cpf and usuario.telefone \
                    and usuario.nivel_verificacao == Usuario.NivelVerificacao.NENHUM:
                usuario.nivel_verificacao = Usuario.NivelVerificacao.FRACO
            usuario.save(update_fields=["email_confirmado_em", "nivel_verificacao"])
        return Response({"detail": "E-mail confirmado. Agora você já pode entrar."})


class ReenviarConfirmacaoView(ApiComCsrf):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email"

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        usuario = Usuario.objects.filter(email__iexact=email, email_confirmado_em__isnull=True, is_active=True).first()
        if usuario:
            enviar_confirmacao(usuario)
        # Resposta igual existindo ou não: não revela quais e-mails têm conta.
        return Response({"detail": "Se houver uma conta pendente com este e-mail, enviamos um novo link."})


class LoginView(ApiComCsrf):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "login"

    def post(self, request):
        s = LoginSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        usuario = authenticate(request, username=s.validated_data["email"].lower(), password=s.validated_data["senha"])
        if usuario is None:
            return Response({"detail": "E-mail ou senha incorretos."}, status=status.HTTP_400_BAD_REQUEST)
        if not usuario.email_confirmado_em:
            return Response({"detail": "Confirme seu e-mail antes de entrar. Procure o link na sua caixa de entrada.",
                             "codigo": "email_nao_confirmado"}, status=status.HTTP_403_FORBIDDEN)
        login(request, usuario)  # troca o id da sessão (evita fixação de sessão)
        return Response(EuSerializer(usuario).data)


class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        logout(request)
        return Response({"detail": "Você saiu."})


class EuView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(EuSerializer(request.user).data)


class EsqueciSenhaView(ApiComCsrf):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email"

    def post(self, request):
        email = str(request.data.get("email", "")).strip().lower()
        usuario = Usuario.objects.filter(email__iexact=email, is_active=True).first()
        if usuario:
            uid = urlsafe_base64_encode(force_bytes(usuario.pk))
            token = default_token_generator.make_token(usuario)
            enviar_email(
                "Redefinição de senha",
                f"Olá, {usuario.nome}.\n\nPara criar uma nova senha, abra o link:\n"
                f"{link_frontend(f'redefinir-senha?uid={uid}&token={token}')}\n\n"
                "Se não foi você que pediu, ignore esta mensagem: sua senha continua a mesma.",
                [usuario.email],
            )
        return Response({"detail": "Se houver uma conta com este e-mail, enviamos um link para criar uma nova senha."})


class RedefinirSenhaView(ApiComCsrf):
    permission_classes = [AllowAny]
    throttle_classes = [ScopedRateThrottle]
    throttle_scope = "email"

    def post(self, request):
        s = RedefinirSenhaSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        invalido = Response({"detail": "Link inválido ou já usado. Peça um novo."}, status=status.HTTP_400_BAD_REQUEST)
        try:
            usuario = Usuario.objects.get(pk=force_str(urlsafe_base64_decode(s.validated_data["uid"])))
        except (Usuario.DoesNotExist, ValueError, TypeError):
            return invalido
        # O token padrão do Django deixa de valer quando a senha muda: o link só funciona uma vez.
        if not default_token_generator.check_token(usuario, s.validated_data["token"]):
            return invalido
        try:
            validate_password(s.validated_data["senha"], usuario)
        except DjangoValidationError as e:
            return Response({"senha": list(e.messages)}, status=status.HTTP_400_BAD_REQUEST)
        usuario.set_password(s.validated_data["senha"])
        usuario.save(update_fields=["password"])
        return Response({"detail": "Senha alterada. Você já pode entrar."})
