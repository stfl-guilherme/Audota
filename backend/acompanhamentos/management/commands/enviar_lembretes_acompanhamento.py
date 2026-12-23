"""
Envia os e-mails de lembrete e de atraso do acompanhamento pós-adoção.

Rodar UMA vez por dia (cron, agendador do servidor), por exemplo às 9h:
    python manage.py enviar_lembretes_acompanhamento
Pode rodar mais de uma vez sem duplicar e-mails: cada marco guarda a data do lembrete enviado.
"""
from django.core.management.base import BaseCommand

from acompanhamentos.servicos import enviar_lembretes


class Command(BaseCommand):
    help = "Envia lembretes e avisos de atraso do acompanhamento pós-adoção (rodar 1x por dia)."

    def handle(self, *args, **opts):
        r = enviar_lembretes()
        self.stdout.write(self.style.SUCCESS(f"Lembretes: {r['lembretes']} · avisos de atraso: {r['atrasos']}"))
