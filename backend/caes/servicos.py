"""
Regras de negócio dos cães, em especial a LINHA DO TEMPO AUTOMÁTICA (docs/02-requisitos.md RF13).

Por que aqui e não em signals? Signals escondem o efeito: quem lê o serializer não vê que um
evento é criado. Chamando estas funções de forma explícita, o caminho fica fácil de seguir.
"""
from django.db import transaction
from django.utils import timezone

from core.protocolos import gerar_protocolo
from core.utils import meio_dia

from .models import Cao, EventoHistorico, Vacina

# Situações que a ONG pode escolher na mão. "em_adocao" e "adotado" só mudam pelo fluxo de
# pedido (adocoes/servicos.py), para nunca existir cão "adotado" sem adoção registrada.
SITUACOES_MANUAIS = {Cao.Situacao.DISPONIVEL, Cao.Situacao.TRATAMENTO}


def nome_responsavel(usuario) -> str:
    if usuario is None:
        return "Audota"
    if getattr(usuario, "instituicao", None):
        return f"{usuario.nome} ({usuario.instituicao.nome})"
    return usuario.nome


def registrar_evento(cao, tipo, descricao, *, responsavel="", usuario=None, data=None, automatico=True):
    return EventoHistorico.objects.create(
        cao=cao, tipo=tipo, descricao=descricao[:300], responsavel=responsavel or nome_responsavel(usuario),
        criado_por=usuario, data=data or timezone.now(), automatico=automatico,
    )


def _chave_vacina(v) -> tuple:
    # Identifica uma dose aplicada. Se a ONG só corrigir o nome do veterinário, não gera evento novo.
    return (v["nome"].strip().lower(), v["dose"].strip().lower(), v.get("aplicada_em"))


def _salvar_vacinas(cao, vacinas, usuario):
    """Substitui a carteira de vacinas e registra evento SÓ para doses aplicadas que não existiam antes."""
    antes = {_chave_vacina({"nome": v.nome, "dose": v.dose, "aplicada_em": v.aplicada_em}) for v in cao.vacinas.all()}
    cao.vacinas.all().delete()
    for v in vacinas:
        Vacina.objects.create(cao=cao, **v)
        if v.get("aplicada_em") and _chave_vacina(v) not in antes:
            registrar_evento(
                cao, EventoHistorico.Tipo.VACINA, f"Vacina {v['nome']} ({v['dose']}) aplicada",
                responsavel=v.get("veterinario") or "", usuario=usuario, data=meio_dia(v["aplicada_em"]),
            )


@transaction.atomic
def criar_cao(dados: dict, vacinas: list[dict], *, instituicao, usuario) -> Cao:
    dados.setdefault("municipio", instituicao.municipio)
    cao = Cao.objects.create(codigo=gerar_protocolo("CAO"), instituicao=instituicao, **dados)
    registrar_evento(cao, EventoHistorico.Tipo.ENTRADA, "Cadastro no Audota", usuario=usuario)
    if cao.castrado:
        registrar_evento(cao, EventoHistorico.Tipo.CASTRACAO, "Castração realizada", usuario=usuario,
                         data=meio_dia(cao.castracao_data) if cao.castracao_data else None)
    if cao.vermifugo_ultima:
        registrar_evento(cao, EventoHistorico.Tipo.VERMIFUGO, "Vermifugação", usuario=usuario,
                         data=meio_dia(cao.vermifugo_ultima))
    _salvar_vacinas(cao, vacinas, usuario)
    return cao


@transaction.atomic
def atualizar_cao(cao: Cao, dados: dict, vacinas: list[dict] | None, *, usuario) -> Cao:
    era_castrado, vermifugo_antes, situacao_antes = cao.castrado, cao.vermifugo_ultima, cao.situacao
    for campo, valor in dados.items():
        setattr(cao, campo, valor)
    cao.save()

    if cao.castrado and not era_castrado:
        registrar_evento(cao, EventoHistorico.Tipo.CASTRACAO, "Castração realizada", usuario=usuario,
                         data=meio_dia(cao.castracao_data) if cao.castracao_data else None)
    if cao.vermifugo_ultima and cao.vermifugo_ultima != vermifugo_antes:
        registrar_evento(cao, EventoHistorico.Tipo.VERMIFUGO, "Vermifugação", usuario=usuario,
                         data=meio_dia(cao.vermifugo_ultima))
    if cao.situacao != situacao_antes:
        tipo = EventoHistorico.Tipo.TRATAMENTO if cao.situacao == Cao.Situacao.TRATAMENTO else EventoHistorico.Tipo.SITUACAO
        registrar_evento(cao, tipo, f"Situação alterada para: {cao.get_situacao_display()}", usuario=usuario)
    if vacinas is not None:
        _salvar_vacinas(cao, vacinas, usuario)
    return cao
