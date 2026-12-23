"""
Classes de permissão do DRF, uma por ator (docs/04-api.md).

Elas respondem "este TIPO de usuário pode usar esta rota?". O "este OBJETO é dele?" é
resolvido filtrando o queryset de cada view (o que não é seu responde 404, não 403, para
não confirmar que existe).
"""
from rest_framework.permissions import BasePermission

from .models import Usuario


def _logado(request):
    return bool(request.user and request.user.is_authenticated and request.user.is_active)


class EhCidadaoVerificado(BasePermission):
    """Cidadão com nível de verificação ao menos "fraco" (e-mail + CPF + telefone)."""

    message = "Esta ação é só para cidadãos com conta verificada (e-mail confirmado, CPF e telefone)."

    def has_permission(self, request, view):
        u = request.user
        return _logado(request) and u.papel == Usuario.Papel.CIDADAO and u.verificado


class EhMembroInstituicao(BasePermission):
    message = "Esta área é só para membros da instituição."

    def has_permission(self, request, view):
        u = request.user
        return (_logado(request) and u.papel == Usuario.Papel.INSTITUICAO
                and u.instituicao_id is not None and u.instituicao.ativa)


class EhFiscal(BasePermission):
    message = "Esta área é só para a fiscalização municipal."

    def has_permission(self, request, view):
        u = request.user
        return _logado(request) and u.papel == Usuario.Papel.FISCAL and u.municipio_id is not None


class EhInstituicaoOuFiscal(BasePermission):
    message = "Esta área é só para instituições e fiscalização."

    def has_permission(self, request, view):
        return EhMembroInstituicao().has_permission(request, view) or EhFiscal().has_permission(request, view)


class EhCidadaoOuInstituicao(BasePermission):
    message = "Esta área é só para cidadãos verificados e instituições."

    def has_permission(self, request, view):
        return EhCidadaoVerificado().has_permission(request, view) or EhMembroInstituicao().has_permission(request, view)


class EhCidadaoOuFiscal(BasePermission):
    message = "Esta área é só para cidadãos verificados e fiscalização."

    def has_permission(self, request, view):
        return EhCidadaoVerificado().has_permission(request, view) or EhFiscal().has_permission(request, view)
