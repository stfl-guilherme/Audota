"""
Fluxo de adoção (docs/05-fluxos.md): pedido -> em análise -> aprovado/recusado -> concluído.
Pedidos concorrentes do mesmo cão ficam "em espera" enquanto há um aprovado (D18) e quem
conclui a adoção é a ONG, informando a data de entrega (D17).

Cada transição trava as linhas do pedido e do cão (select_for_update) dentro de uma transação.
Isso evita, por exemplo, dois membros da ONG aprovarem dois pedidos diferentes do mesmo cão
no mesmo segundo. As constraints do banco (adocoes/models.py) são a segunda barreira.
"""
from datetime import date

from django.db import transaction
from django.utils import timezone

from acompanhamentos.servicos import criar_marcos
from caes.models import Cao, EventoHistorico
from caes.servicos import registrar_evento
from contas.documentos import VERSOES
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


MOTIVO_ADOTADO_POR_OUTRA_FAMILIA = "Cão adotado por outra família"


def _em_espera(cao, exceto=None):
    qs = cao.pedidos.select_for_update().filter(status=S.EM_ESPERA)
    return qs.exclude(pk=exceto.pk) if exceto else qs


def _devolver_espera_para_analise(cao):
    """A adoção aprovada não se concretizou: quem esperava volta para análise e a ONG vê o alerta."""
    agora = timezone.now()
    for outro in _em_espera(cao):
        outro.status = S.EM_ANALISE
        outro.retornou_da_espera_em = agora
        outro.save(update_fields=["status", "retornou_da_espera_em"])
        _avisar_adotante(outro, "de_volta")


def versao_termo_aceita(pedido) -> str | None:
    """Última versão do Termo de Adoção que o adotante aceitou para este pedido."""
    # .all() em Python aproveita o prefetch da listagem (evita uma consulta por pedido).
    aceites = [c for c in pedido.consentimentos.all() if c.documento == Consentimento.Documento.TERMO_ADOCAO]
    return max(aceites, key=lambda c: (c.aceito_em, c.pk)).versao if aceites else None


def termo_desatualizado(pedido) -> bool:
    return versao_termo_aceita(pedido) != VERSOES["termo_adocao"]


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

    # Se o cão já tem um pedido aprovado, o novo entra direto na espera (D18).
    status_inicial = S.EM_ESPERA if cao.pedidos.filter(status=S.APROVADO).exists() else S.NOVO
    pedido = PedidoAdocao.objects.create(protocolo=gerar_protocolo("ADO"), cao=cao, adotante=adotante,
                                         status=status_inicial, **dados)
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
    # Os outros pedidos abertos do mesmo cão ficam EM ESPERA, não recusados (D18): se esta
    # adoção não se concretizar, eles voltam para análise.
    outros = cao.pedidos.select_for_update().exclude(pk=pedido.pk).filter(status__in=[S.NOVO, S.EM_ANALISE])
    for outro in outros:
        outro.status = S.EM_ESPERA
        outro.save(update_fields=["status"])
        _avisar_adotante(outro, "em_espera")

    pedido.status = S.APROVADO
    pedido.decidido_em = agora
    pedido.decidido_por = usuario
    pedido.retornou_da_espera_em = None
    pedido.save(update_fields=["status", "decidido_em", "decidido_por", "retornou_da_espera_em"])
    _avisar_adotante(pedido, "aprovado")
    return pedido


@transaction.atomic
def recusar(pedido, usuario, motivo: str) -> PedidoAdocao:
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, [S.NOVO, S.EM_ANALISE, S.EM_ESPERA, S.APROVADO], "recusado")
    era_aprovado = pedido.status == S.APROVADO
    pedido.status = S.RECUSADO
    pedido.motivo_recusa = (motivo or "").strip()[:300]
    pedido.decidido_em = timezone.now()
    pedido.decidido_por = usuario
    pedido.save(update_fields=["status", "motivo_recusa", "decidido_em", "decidido_por"])
    if era_aprovado:
        _devolver_espera_para_analise(cao)
    _liberar_cao_se_sem_pedidos(cao)
    _avisar_adotante(pedido, "recusado")
    return pedido


@transaction.atomic
def cancelar(pedido) -> PedidoAdocao:
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, PedidoAdocao.ABERTOS, "cancelado")
    era_aprovado = pedido.status == S.APROVADO
    pedido.status = S.CANCELADO
    pedido.save(update_fields=["status"])
    if era_aprovado:
        _devolver_espera_para_analise(cao)
    _liberar_cao_se_sem_pedidos(cao)
    return pedido


@transaction.atomic
def aceitar_termo_atual(pedido, *, versao_termo: str, ip=None) -> PedidoAdocao:
    """O Termo de Adoção mudou depois do pedido: o adotante aceita a versão vigente."""
    pedido, _ = _travar(pedido)
    _exigir_status(pedido, PedidoAdocao.ABERTOS, "atualizado")
    if not termo_desatualizado(pedido):
        raise RegraViolada("Você já aceitou a versão atual do Termo de Adoção.")
    _consentir(pedido.adotante, Consentimento.Documento.TERMO_ADOCAO, versao_termo,
               Consentimento.Contexto.REACEITE, pedido, ip)
    return pedido


@transaction.atomic
def concluir(pedido, usuario, *, data_entrega: date | None = None) -> PedidoAdocao:
    """
    A ONG registra a entrega do cão à família (D17). O aceite do termo é do adotante, feito no
    pedido; se o termo mudou desde então, é preciso o novo aceite antes de concluir.
    Efeitos: cão adotado, evento na linha do tempo, 3 marcos contados da data de entrega e os
    pedidos que estavam em espera para este cão são recusados.
    """
    pedido, cao = _travar(pedido)
    _exigir_status(pedido, [S.APROVADO], "concluído")
    hoje = timezone.localdate()
    data_entrega = data_entrega or hoje
    if data_entrega > hoje:
        raise RegraViolada("A data de entrega não pode ser no futuro.")
    if pedido.decidido_em and data_entrega < timezone.localdate(pedido.decidido_em):
        raise RegraViolada("A data de entrega não pode ser anterior à aprovação do pedido.")
    if termo_desatualizado(pedido):
        raise RegraViolada("O Termo de Adoção foi atualizado depois do pedido. O adotante precisa aceitar a "
                           "versão atual em Minha conta antes de a adoção ser concluída.")

    agora = timezone.now()
    pedido.status = S.CONCLUIDO
    pedido.concluido_em = agora
    pedido.data_entrega = data_entrega
    pedido.concluido_por = usuario
    pedido.save(update_fields=["status", "concluido_em", "data_entrega", "concluido_por"])

    for outro in _em_espera(cao, exceto=pedido):
        outro.status = S.RECUSADO
        outro.motivo_recusa = MOTIVO_ADOTADO_POR_OUTRA_FAMILIA
        outro.decidido_em = agora
        outro.decidido_por = usuario
        outro.save(update_fields=["status", "motivo_recusa", "decidido_em", "decidido_por"])
        _avisar_adotante(outro, "recusado")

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
                 f"Combine a retirada com a ONG. A ONG registra a entrega no Audota e o acompanhamento\n"
                 f"pós-adoção começa a contar desse dia: {link_frontend('minha-conta')}")
    elif resultado == "em_espera":
        assunto = f"Seu pedido para adotar {pedido.cao.nome} está em espera"
        corpo = (f"Há outro pedido aprovado para {pedido.cao.nome}. O seu ({pedido.protocolo}) fica em espera:\n"
                 f"se aquela adoção não se concretizar, ele volta para análise da {pedido.cao.instituicao.nome}.\n\n"
                 f"Acompanhe em: {link_frontend('minha-conta')}")
    elif resultado == "de_volta":
        assunto = f"Seu pedido para adotar {pedido.cao.nome} voltou para análise"
        corpo = (f"O pedido {pedido.protocolo} saiu da espera e voltou para análise da "
                 f"{pedido.cao.instituicao.nome}.\n\nAcompanhe em: {link_frontend('minha-conta')}")
    else:
        assunto = f"Atualização do seu pedido para adotar {pedido.cao.nome}"
        corpo = (f"O pedido {pedido.protocolo} não foi aprovado desta vez."
                 + (f"\nMotivo: {pedido.motivo_recusa}" if pedido.motivo_recusa else "")
                 + f"\n\nOutros cães esperam por você: {link_frontend('caes')}")
    enviar_email(assunto, corpo, [pedido.adotante.email])

