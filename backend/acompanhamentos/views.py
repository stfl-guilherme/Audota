from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import FileResponse, Http404
from django.utils import timezone
from rest_framework import serializers, status
from rest_framework.response import Response
from rest_framework.views import APIView

from adocoes.serializers import resumo_cao
from contas.models import Usuario
from contas.permissoes import EhCidadaoOuInstituicao
from core import midia
from core.arquivos import classificar_midia
from core.views import ApiComCsrf

from . import servicos
from .models import MarcoAcompanhamento, MidiaAcompanhamento

# Máximo de arquivos por envio: evita que um envio só lote o disco (os limites por arquivo ficam em settings).
MAX_ARQUIVOS = 10


def marcos_visiveis(usuario):
    """
    Cidadão: só os marcos das PRÓPRIAS adoções. Instituição: os das adoções dos seus cães.
    Fiscal e visitante não têm acesso (a permissão da view já barra).
    """
    qs = (MarcoAcompanhamento.objects
          .select_related("adocao__cao", "adocao__adotante")
          .prefetch_related("midias", "adocao__cao__fotos")
          .order_by("previsto_para", "id"))
    if usuario.papel == Usuario.Papel.INSTITUICAO:
        return qs.filter(adocao__cao__instituicao_id=usuario.instituicao_id)
    return qs.filter(adocao__adotante=usuario)


class MarcoSerializer(serializers.ModelSerializer):
    tipo_texto = serializers.CharField(source="get_tipo_display")
    abre_em = serializers.DateField()
    atrasa_em = serializers.DateField()
    situacao = serializers.CharField()
    adocao = serializers.SerializerMethodField()
    midias = serializers.SerializerMethodField()

    class Meta:
        model = MarcoAcompanhamento
        fields = ["id", "tipo", "tipo_texto", "previsto_para", "abre_em", "atrasa_em", "situacao",
                  "entregue_em", "relato", "adocao", "midias"]

    def get_adocao(self, m):
        a = m.adocao
        return {"id": a.id, "protocolo": a.protocolo, "concluido_em": a.concluido_em, "data_entrega": a.data_entrega,
                "adotante": a.adotante.nome, "cao": resumo_cao(a.cao)}

    def get_midias(self, m):
        # Arquivos privados: o endereço é uma rota da API que confere a permissão a cada download.
        return [{"id": x.id, "tipo": x.tipo, "tamanho_bytes": x.tamanho_bytes,
                 "url": f"/api/acompanhamentos/midias/{x.id}/arquivo/"} for x in m.midias.all()]


class MarcosView(APIView):
    """GET /api/acompanhamentos/?situacao=pendente|atrasado|entregue|aguardando"""

    permission_classes = [EhCidadaoOuInstituicao]

    def get(self, request):
        marcos = list(marcos_visiveis(request.user))
        filtro = request.query_params.get("situacao")
        if filtro:
            # A situação é calculada (não é coluna), então o filtro é feito em Python.
            hoje = timezone.localdate()
            marcos = [m for m in marcos if m.situacao_em(hoje) == filtro]
        return Response(MarcoSerializer(marcos, many=True).data)


class EntregarView(ApiComCsrf):
    """POST multipart /api/acompanhamentos/<id>/entregar/ — só o adotante do próprio marco."""

    permission_classes = [EhCidadaoOuInstituicao]

    def post(self, request, pk):
        if request.user.papel != Usuario.Papel.CIDADAO:
            return Response({"detail": "Só a família adotante envia o acompanhamento."}, status=status.HTTP_403_FORBIDDEN)
        marco = marcos_visiveis(request.user).filter(pk=pk).first()
        if not marco:
            raise Http404
        arquivos = request.FILES.getlist("arquivos")
        if len(arquivos) > MAX_ARQUIVOS:
            return Response({"arquivos": [f"Envie no máximo {MAX_ARQUIVOS} arquivos por vez."]}, status=400)
        try:
            validados = [(a, classificar_midia(a)) for a in arquivos]
            # Foto/vídeo do lar revela onde a família mora: sem metadados antes de salvar (docs/06-lgpd.md).
            validados = [(midia.limpar(a, tipo), tipo) for a, tipo in validados]
        except DjangoValidationError as e:
            return Response({"arquivos": e.messages}, status=400)
        try:
            marco = servicos.entregar(marco, relato=str(request.data.get("relato", ""))[:2000], arquivos=validados)
        except servicos.EnvioInvalido as e:
            return Response({"detail": str(e)}, status=400)
        return Response(MarcoSerializer(marcos_visiveis(request.user).get(pk=marco.pk)).data)


class MidiaArquivoView(APIView):
    """Download de foto/vídeo do acompanhamento: só o adotante e a ONG do cão."""

    permission_classes = [EhCidadaoOuInstituicao]

    def get(self, request, pk):
        midia = MidiaAcompanhamento.objects.filter(pk=pk, marco__in=marcos_visiveis(request.user)).first()
        if not midia:
            raise Http404
        resp = FileResponse(midia.arquivo.open("rb"))
        resp["Cache-Control"] = "private, no-store"
        resp["X-Content-Type-Options"] = "nosniff"
        return resp
