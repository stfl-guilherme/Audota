"""
Fluxo de adoção (docs/05-fluxos.md): pedido -> em análise -> aprovado/recusado -> concluído.

Cada transição trava as linhas do pedido e do cão (select_for_update) dentro de uma transação.
Isso evita, por exemplo, dois membros da ONG aprovarem dois pedidos diferentes do mesmo cão
no mesmo segundo. As constraints do banco (adocoes/models.py) são a segunda barreira.
"""
from django.db import transaction
from django.utils import timezone

from acompanhamentos.servicos import criar_marcos
from caes.models import Cao, EventoHistorico
from caes.servicos import registrar_evento
from contas.models import Consentimento
from core.emails import enviar_email, link_frontend
from core.protocolos import gerar_protocolo

from .models import PedidoAdocao

S = PedidoAdocao.Status


class TransicaoInvalida(Exception):
    """Ação não permitida no status atual do pedido (a view devolve 409)."""


class RegraViolada(Exception):
    """Regra de negócio que impede a ação (a view devolve 400)."""


def _exigir_status(pedido, permitidos, acao):
    if pedido.status not in permitidos:
        raise TransicaoInvalida(
            f"Este pedido não pode ser {acao} no status atual ({pedido.get_status_display()})."
        )


def _travar(pedido):
    """Relê pedido e cão do banco com trava de linha (o objeto em memória pode estar velho)."""
    pedido = PedidoAdocao.objects.select_for_update().get(pk=pedido.pk)
    cao = Cao.objects.select_for_update().get(pk=pedido.cao_id)
    pedido.cao = cao
    return pedido, cao


def _liberar_cao_se_sem_pedidos(cao):
    """Se não sobrou nenhum pedido aberto, o cão volta para a vitrine como disponível."""
    if cao.situacao == Cao.Situacao.EM_ADOCAO and not cao.pedidos.filter(status__in=PedidoAdocao.ABERTOS).exists():
        cao.situacao = Cao.Situacao.DISPONIVEL
        cao.save(update_fields=["situacao"])


def _consentir(usuario, documento, versao, contexto, pedido, ip):
    Consentimento.objects.create(usuario=usuario, documento=documento, versao=versao, contexto=contexto, pedido=pedido, ip=ip)


@transaction.atomic
def criar_pedido(*, adotante, cao, dados: dict, versao_termo: str, versao_privacidade: str, ip=None) -> PedidoAdocao:
    cao = Cao.objects.select_for_update().get(pk=cao.pk)
    # Só se pede adoção de cão disponível ou que já tem pedido (a pessoa entra na "fila").
    if cao.situacao not in (Cao.Situacao.DISPONIVEL, Cao.Situacao.EM_ADOCAO):
        raise RegraViolada(f"{cao.nome} não está disponível para adoção no momento.")
    if cao.pedidos.filter(adotante=adotante, status__in=PedidoAdocao.ABERTOS).exists():
        raise RegraViolada(f"Você já tem um pedido em andamento para {cao.nome}.")

    pedido = PedidoAdocao.objects.create(protocolo=gerar_protocolo("ADO"), cao=cao, adotante=adotante, **dados)
    _consentir(adotante, Consentimento.Documento.TERMO_ADOCAO, versao_termo, Consentimento.Contexto.PEDIDO, pedido, ip)
    _consentir(adotante, Consentimento.Documento.POLITICA_PRIVACIDADE, versao_privacidade, Consentimento.Contexto.PEDIDO, pedido, ip)

    if cao.situacao == Cao.Situacao.DISPONIVEL:
        cao.situacao = Cao.Situacao.EM_ADOCAO
        cao.save(update_fields=["situacao"])

    enviar_email(
        f"Novo pedido de adoção para {cao.nome}",
        f"{adotante.nome} pediu para adotar {cao.nome} ({cao.codigo}).\n"
        f"Protocolo: {pedido.protocolo}\n\nAnalise em: {link_frontend('instituicao/pedidos')}",
        [cao.instituicao.email],
    )
    return pedido


@transaction.atomic
def analisar(pedido, usuario) -> PedidoAdocao:
    pedido, _ = _travar(pedido)
    _exigir_status(pedido, [S.NOVO], "colocado em análise")
    pedido.status = S.EM_ANALISE
    pedido.decidido_por = usuario
    pedido.save(update_fields=["status", "decidido_por"])
    return pedido


@transaction.atomic
def aprovar(pedido, usuario) -> PedidoAdocao:
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, [S.NOVO, S.EM_ANALISE], "aprovado")
    agora = timezone.now()
    # Os outros pedidos abertos do mesmo cão são encerrados (docs/PENDENCIAS.md P11).
    outros = cao.pedidos.select_for_update().exclude(pk=pedido.pk).filter(status__in=[S.NOVO, S.EM_ANALISE])
    for outro in outros:
        outro.status = S.RECUSADO
        outro.motivo_recusa = "Outro pedido para este cão foi aprovado."
        outro.decidido_em = agora
        outro.decidido_por = usuario
        outro.save(update_fields=["status", "motivo_recusa", "decidido_em", "decidido_por"])
        _avisar_adotante(outro, "recusado")

    pedido.status = S.APROVADO
    pedido.decidido_em = agora
    pedido.decidido_por = usuario
    pedido.save(update_fields=["status", "decidido_em", "decidido_por"])
    _avisar_adotante(pedido, "aprovado")
    return pedido


@transaction.atomic
def recusar(pedido, usuario, motivo: str) -> PedidoAdocao:
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, [S.NOVO, S.EM_ANALISE, S.APROVADO], "recusado")
    pedido.status = S.RECUSADO
    pedido.motivo_recusa = (motivo or "").strip()[:300]
    pedido.decidido_em = timezone.now()
    pedido.decidido_por = usuario
    pedido.save(update_fields=["status", "motivo_recusa", "decidido_em", "decidido_por"])
    _liberar_cao_se_sem_pedidos(cao)
    _avisar_adotante(pedido, "recusado")
    return pedido


@transaction.atomic
def cancelar(pedido) -> PedidoAdocao:
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, PedidoAdocao.ABERTOS, "cancelado")
    pedido.status = S.CANCELADO
    pedido.save(update_fields=["status"])
    _liberar_cao_se_sem_pedidos(cao)
    return pedido


@transaction.atomic
def concluir(pedido, *, versao_termo: str, ip=None) -> PedidoAdocao:
    """
    O adotante conclui a adoção aceitando o termo na retirada (docs/PENDENCIAS.md P10).
    Efeitos: cão adotado, evento na linha do tempo e os 3 marcos de acompanhamento obrigatórios.
    """
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, [S.APROVADO], "concluído")
    agora = timezone.now()
    pedido.status = S.CONCLUIDO
    pedido.concluido_em = agora
    pedido.save(update_fields=["status", "concluido_em"])
    _consentir(pedido.adotante, Consentimento.Documento.TERMO_ADOCAO, versao_termo, Consentimento.Contexto.CONCLUSAO, pedido, ip)

    cao.situacao = Cao.Situacao.ADOTADO
    cao.adotado_em = agora
    cao.save(update_fields=["situacao", "adotado_em"])
    # A descrição NÃO leva o nome do adotante: a linha do tempo é pública.
    registrar_evento(cao, EventoHistorico.Tipo.ADOCAO, f"Adoção concluída ({pedido.protocolo})",
                     responsavel=cao.instituicao.nome)
    criar_marcos(pedido)
    return pedido


def _avisar_adotante(pedido, resultado):
    if resultado == "aprovado":
        assunto = f"Seu pedido para adotar {pedido.cao.nome} foi aprovado!"
        corpo = (f"Boa notícia! O pedido {pedido.protocolo} foi aprovado pela {pedido.cao.instituicao.nome}.\n"
                 f"Combine a retirada com a ONG e, no dia, confirme a adoção aceitando o termo em:\n"
                 f"{link_frontend('minha-conta')}")
    else:
        assunto = f"Atualização do seu pedido para adotar {pedido.cao.nome}"
        corpo = (f"O pedido {pedido.protocolo} não foi aprovado desta vez."
                 + (f"\nMotivo: {pedido.motivo_recusa}" if pedido.motivo_recusa else "")
                 + f"\n\nOutros cães esperam por você: {link_frontend('caes')}")
    enviar_email(assunto, corpo, [pedido.adotante.email])

