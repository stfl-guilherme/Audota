from datetime import date, datetime, time

from django.utils import timezone


def ip_da_requisicao(request) -> str | None:
    """
    IP de quem fez a requisição. Atrás de proxy reverso (produção), o IP real vem em
    X-Forwarded-For; o proxy precisa ser configurado para sobrescrever esse cabeçalho.
    """
    encaminhado = request.META.get("HTTP_X_FORWARDED_FOR")
    if encaminhado:
        return encaminhado.split(",")[0].strip()
    return request.META.get("REMOTE_ADDR")


def meio_dia(d: date) -> datetime:
    """Data -> datetime às 12h no fuso local. Meio-dia evita que a data "volte um dia" ao converter fuso."""
    return timezone.make_aware(datetime.combine(d, time(12, 0)))


def somar_meses(d: date, meses: int) -> date:
    """Soma meses de calendário. 31/01 + 1 mês = 28/02 (ou 29/02): o dia é ajustado ao último do mês."""
    mes = d.month - 1 + meses
    ano = d.year + mes // 12
    mes = mes % 12 + 1
    bissexto = ano % 4 == 0 and (ano % 100 != 0 or ano % 400 == 0)
    dias_no_mes = [31, 29 if bissexto else 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mes - 1]
    return date(ano, mes, min(d.day, dias_no_mes))
