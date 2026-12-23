from django.db import transaction
from django.utils import timezone

from .models import SequenciaProtocolo


def gerar_protocolo(prefixo: str) -> str:
    """Devolve o próximo protocolo do ano, ex.: gerar_protocolo("DEN") -> "DEN-2026-0007"."""
    ano = timezone.localdate().year
    with transaction.atomic():
        seq, _ = SequenciaProtocolo.objects.select_for_update().get_or_create(prefixo=prefixo, ano=ano)
        seq.ultimo += 1
        seq.save(update_fields=["ultimo"])
        return f"{prefixo}-{ano}-{seq.ultimo:04d}"
