from django.db import transaction

from contas.models import Usuario
from core.emails import enviar_email, link_frontend
from core.protocolos import gerar_protocolo

from .models import AcessoDadosDenunciante, Denuncia, FotoDenuncia, HistoricoDenuncia


@transaction.atomic
def criar_denuncia(*, denunciante, dados: dict, fotos: list) -> Denuncia:
    den = Denuncia.objects.create(protocolo=gerar_protocolo("DEN"), denunciante=denunciante, **dados)
    for f in fotos:
        FotoDenuncia.objects.create(denuncia=den, arquivo=f)
    HistoricoDenuncia.objects.create(denuncia=den, status=den.status, nota="Denúncia registrada pelo app", autor=denunciante)
    # Aviso aos fiscais do município SEM a identidade do denunciante (e-mail pode ser encaminhado).
    fiscais = Usuario.objects.filter(papel=Usuario.Papel.FISCAL, municipio=den.municipio, is_active=True)
    enviar_email(
        f"Nova denúncia {den.protocolo} ({den.get_tipo_display()})",
        f"Uma nova denúncia foi registrada em {den.municipio.nome}.\n"
        f"Protocolo: {den.protocolo}\nTipo: {den.get_tipo_display()}\n\nVeja em: {link_frontend('fiscal')}",
        [f.email for f in fiscais],
    )
    return den


@transaction.atomic
def mudar_status(denuncia, *, status: str, nota: str, autor) -> Denuncia:
    denuncia.status = status
    denuncia.save(update_fields=["status", "atualizado_em"])
    HistoricoDenuncia.objects.create(denuncia=denuncia, status=status, nota=nota.strip()[:500], autor=autor)
    enviar_email(
        f"Atualização da sua denúncia {denuncia.protocolo}",
        f"Sua denúncia agora está: {denuncia.get_status_display()}.\n{nota}\n\n"
        f"Acompanhe em: {link_frontend('denuncia/acompanhar')}",
        [denuncia.denunciante.email],
    )
    return denuncia


def registrar_acesso(denuncia, usuario, ip, contexto="api_detalhe"):
    """Auditoria (RF26): toda vez que a identidade do denunciante é mostrada a alguém."""
    return AcessoDadosDenunciante.objects.create(denuncia=denuncia, usuario=usuario, ip=ip, contexto=contexto)
