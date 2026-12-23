"""Token do link de confirmação de e-mail: assinado com a SECRET_KEY e com validade (sem tabela extra)."""
from django.conf import settings
from django.core import signing

SALT = "audota.contas.confirmar-email"


def gerar_token(usuario) -> str:
    # Inclui o e-mail: se a pessoa trocar o e-mail, o link antigo deixa de valer.
    return signing.dumps({"u": usuario.pk, "e": usuario.email}, salt=SALT)


def ler_token(token: str) -> dict:
    """Levanta signing.BadSignature (inclui SignatureExpired) se o token for inválido ou vencido."""
    return signing.loads(token, salt=SALT, max_age=settings.AUDOTA_CONFIRMACAO_EMAIL_DIAS * 86400)
