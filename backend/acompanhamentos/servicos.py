"""
Acompanhamento pós-adoção OBRIGATÓRIO: 3 marcos (1º mês, 6º mês, 1 ano).
"""
from django.db import transaction
from django.utils import timezone

from caes.models import EventoHistorico
from caes.servicos import registrar_evento
from core.emails import enviar_email, link_frontend
from core.utils import somar_meses

from .models import MarcoAcompanhamento, MidiaAcompanhamento

Sit = MarcoAcompanhamento.Situacao


class EnvioInvalido(Exception):
    pass


def criar_marcos(adocao):
    """
    Chamado na conclusão da adoção. Datas por meses de calendário a partir da DATA DE ENTREGA
    do cão à família (informada pela ONG), não do dia em que o sistema registrou a conclusão.
    """
    base = adocao.data_entrega or timezone.localdate(adocao.concluido_em)
    for tipo, meses in MarcoAcompanhamento.MESES.items():
        MarcoAcompanhamento.objects.get_or_create(
            adocao=adocao, tipo=tipo, defaults={"previsto_para": somar_meses(base, meses)}
        )


@transaction.atomic
def entregar(marco, *, relato: str, arquivos: list[tuple[object, str]]) -> MarcoAcompanhamento:
    """`arquivos` = lista de (arquivo já validado, "imagem"|"video")."""
    marco = MarcoAcompanhamento.objects.select_for_update().select_related("adocao__cao").get(pk=marco.pk)
    situacao = marco.situacao
    if situacao == Sit.ENTREGUE:
        raise EnvioInvalido("Este acompanhamento já foi enviado.")
    if situacao == Sit.AGUARDANDO:
        # Envio muito antecipado não vale: a ideia é ver o cão depois de um tempo no novo lar.
        raise EnvioInvalido(f"O envio deste acompanhamento abre em {marco.abre_em:%d/%m/%Y}.")
    if not arquivos:
        raise EnvioInvalido("Envie pelo menos uma foto ou vídeo.")

    for arquivo, tipo in arquivos:
        MidiaAcompanhamento.objects.create(marco=marco, arquivo=arquivo, tipo=tipo, tamanho_bytes=arquivo.size)
    marco.relato = (relato or "").strip()
    marco.entregue_em = timezone.now()
    marco.save(update_fields=["relato", "entregue_em"])

    cao = marco.adocao.cao
    registrar_evento(cao, EventoHistorico.Tipo.ACOMPANHAMENTO,
                     f"Acompanhamento do {marco.get_tipo_display()} enviado pela família adotante",
                     responsavel="Família adotante")
    return marco


def enviar_lembretes(hoje=None) -> dict:
    """
    Usado pelo comando `enviar_lembretes_acompanhamento` (rodar 1x por dia).
    Cada marco recebe no máximo UM lembrete (quando a janela abre) e UM aviso de atraso:
    as datas gravadas impedem repetição mesmo se o comando rodar várias vezes no dia.
    """
    hoje = hoje or timezone.localdate()
    agora = timezone.now()
    contagem = {"lembretes": 0, "atrasos": 0}
    atrasados_por_ong: dict = {}

    marcos = (MarcoAcompanhamento.objects.filter(entregue_em__isnull=True)
              .select_related("adocao__adotante", "adocao__cao__instituicao"))
    for m in marcos:
        situacao = m.situacao_em(hoje)
        cao, adotante = m.adocao.cao, m.adocao.adotante
        if situacao == Sit.PENDENTE and not m.lembrete_enviado_em:
            enviar_email(
                f"Hora de contar como {cao.nome} está ({m.get_tipo_display()})",
                f"Olá, {adotante.nome}!\n\nChegou a hora do acompanhamento do {m.get_tipo_display()} de {cao.nome}.\n"
                f"Envie fotos ou vídeos até {m.atrasa_em:%d/%m/%Y} em: {link_frontend('minha-conta')}\n\n"
                "Esse envio faz parte do termo de adoção responsável. Obrigado por cuidar!",
                [adotante.email],
            )
            m.lembrete_enviado_em = agora
            m.save(update_fields=["lembrete_enviado_em"])
            contagem["lembretes"] += 1
        elif situacao == Sit.ATRASADO and not m.aviso_atraso_enviado_em:
            enviar_email(
                f"Acompanhamento de {cao.nome} atrasado",
                f"Olá, {adotante.nome}.\n\nO acompanhamento do {m.get_tipo_display()} de {cao.nome} "
                f"estava previsto para {m.previsto_para:%d/%m/%Y} e ainda não chegou.\n"
                f"Envie fotos ou vídeos em: {link_frontend('minha-conta')}\n\n"
                f"Dúvidas? Fale com a {cao.instituicao.nome}.",
                [adotante.email],
            )
            m.aviso_atraso_enviado_em = agora
            m.save(update_fields=["aviso_atraso_enviado_em"])
            contagem["atrasos"] += 1
            atrasados_por_ong.setdefault(cao.instituicao, []).append(m)

    # A ONG recebe UM resumo com os marcos que ficaram atrasados nesta rodada.
    for ong, lista in atrasados_por_ong.items():
        linhas = "\n".join(f"- {m.adocao.cao.nome}: {m.get_tipo_display()} (previsto {m.previsto_para:%d/%m/%Y})" for m in lista)
        enviar_email("Acompanhamentos atrasados", f"Marcos que ficaram atrasados:\n{linhas}\n\n"
                     f"Veja no painel: {link_frontend('instituicao/acompanhamentos')}", [ong.email])
    return contagem
