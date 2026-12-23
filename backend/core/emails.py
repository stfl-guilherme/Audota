"""Envio de e-mails do sistema. No desenvolvimento, o backend de console imprime no terminal."""
import logging

from django.conf import settings
from django.core.mail import send_mail
from django.db import transaction

log = logging.getLogger("audota")


def enviar_email(assunto: str, corpo: str, destinatarios: list[str]) -> None:
    """
    Envia DEPOIS que a transação do banco confirmar (on_commit): se a operação der erro e for
    desfeita, ninguém recebe e-mail de algo que não aconteceu. Falha no envio só gera log:
    um servidor de e-mail fora do ar não pode impedir um pedido de adoção de ser registrado.
    """
    destinos = [d for d in destinatarios if d]
    if not destinos:
        return

    def _enviar():
        try:
            send_mail(f"[Audota] {assunto}", corpo, settings.DEFAULT_FROM_EMAIL, destinos)
        except Exception:  # pragma: no cover - depende do servidor de e-mail
            log.exception("Falha ao enviar e-mail '%s' para %s", assunto, destinos)

    transaction.on_commit(_enviar)


def link_frontend(caminho: str) -> str:
    """O frontend usa HashRouter: os links ficam no formato http://site/#/caminho."""
    return f"{settings.FRONTEND_URL}/#/{caminho.lstrip('/')}"
