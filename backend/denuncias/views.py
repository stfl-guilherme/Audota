from decimal import Decimal

from django.core.exceptions import ValidationError as DjangoValidationError
from django.http import FileResponse, Http404
from rest_framework import mixins, serializers, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.throttling import ScopedRateThrottle
from rest_framework.views import APIView

from contas.models import Usuario
from contas.permissoes import EhCidadaoOuFiscal
from core import midia
from core.arquivos import validar_imagem
from core.utils import ip_da_requisicao
from municipios.models import Municipio

from . import servicos
from .models import Denuncia, FotoDenuncia

MAX_FOTOS = 5


def denuncias_visiveis(usuario):
    """
    Cidadão: só as denúncias que ELE fez. Fiscal: as do município dele.
    A ONG e o visitante não chegam aqui (a permissão barra): a ONG nunca vê denúncia nem denunciante.
    """
    qs = Denuncia.objects.select_related("municipio").prefetch_related("fotos", "historico")
    if usuario.papel == Usuario.Papel.FISCAL:
        return qs.filter(municipio_id=usuario.municipio_id)
    return qs.filter(denunciante=usuario)


class DenunciaSerializer(serializers.ModelSerializer):
    """
    Leitura SEM a identidade do denunciante. A identidade só é acrescentada no detalhe
    para o fiscal (DenunciasViewSet.retrieve), e cada acesso é registrado.
    """

    municipio = serializers.CharField(source="municipio.nome")
    fotos = serializers.SerializerMethodField()
    historico = serializers.SerializerMethodField()

    class Meta:
        model = Denuncia
        fields = ["id", "protocolo", "tipo", "municipio", "endereco", "referencia", "latitude", "longitude",
                  "descricao", "status", "criado_em", "fotos", "historico"]

    def get_fotos(self, d):
        return [f"/api/denuncias/fotos/{f.id}/arquivo/" for f in d.fotos.all()]

    def get_historico(self, d):
        # Sem o autor: o denunciante vê o andamento, não o nome de quem fiscalizou.
        return [{"data": h.criado_em, "status": h.status, "nota": h.nota} for h in d.historico.all()]


class NovaDenunciaSerializer(serializers.Serializer):
    tipo = serializers.ChoiceField(Denuncia.Tipo.choices)
    municipio = serializers.SlugRelatedField(slug_field="nome", queryset=Municipio.objects.ativos(),
                                             error_messages={"does_not_exist": "Município não atendido no piloto."})
    endereco = serializers.CharField(max_length=200)
    referencia = serializers.CharField(max_length=200, required=False, allow_blank=True, default="")
    # Localização obrigatória (decisão do cliente): ajuda a fiscalização a achar o local.
    latitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal("-90"), max_value=Decimal("90"))
    longitude = serializers.DecimalField(max_digits=9, decimal_places=6, min_value=Decimal("-180"), max_value=Decimal("180"))
    descricao = serializers.CharField(min_length=20, max_length=3000)


class MudarStatusSerializer(serializers.Serializer):
    status = serializers.ChoiceField(Denuncia.Status.choices)
    nota = serializers.CharField(min_length=3, max_length=500)


class DenunciasViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    permission_classes = [EhCidadaoOuFiscal]
    serializer_class = DenunciaSerializer

    def get_queryset(self):
        qs = denuncias_visiveis(self.request.user)
        protocolo = self.request.query_params.get("protocolo")
        if protocolo:
            qs = qs.filter(protocolo__iexact=protocolo.strip())
        return qs

    def get_throttles(self):
        if self.action == "create":
            self.throttle_scope = "denuncia"
            return [ScopedRateThrottle()]
        return super().get_throttles()

    def _eh_fiscal(self):
        return self.request.user.papel == Usuario.Papel.FISCAL

    def retrieve(self, request, pk=None):
        denuncia = self.get_object()
        dados = self.get_serializer(denuncia).data
        if self._eh_fiscal():
            # LGPD: a identidade só aparece aqui, só para o fiscal, e o acesso fica no log de auditoria.
            servicos.registrar_acesso(denuncia, request.user, ip_da_requisicao(request))
            d = denuncia.denunciante
            dados["denunciante"] = {"nome": d.nome, "email": d.email, "telefone": d.telefone, "cpf": d.cpf_formatado}
        return Response(dados)

    def create(self, request):
        if self._eh_fiscal():
            raise PermissionDenied("Denúncias são registradas por cidadãos.")
        s = NovaDenunciaSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        fotos = request.FILES.getlist("fotos")
        if not fotos:
            return Response({"fotos": ["Envie pelo menos uma foto."]}, status=400)
        if len(fotos) > MAX_FOTOS:
            return Response({"fotos": [f"Envie no máximo {MAX_FOTOS} fotos."]}, status=400)
        try:
            for f in fotos:
                validar_imagem(f)
            # A foto pode revelar onde o denunciante estava: sai sem EXIF/GPS (docs/06-lgpd.md).
            fotos = [midia.limpar(f, "imagem") for f in fotos]
        except DjangoValidationError as e:
            return Response({"fotos": e.messages}, status=400)
        den = servicos.criar_denuncia(denunciante=request.user, dados=s.validated_data, fotos=fotos)
        return Response(self.get_serializer(denuncias_visiveis(request.user).get(pk=den.pk)).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def status(self, request, pk=None):
        if not self._eh_fiscal():
            raise PermissionDenied("Só a fiscalização muda o status de uma denúncia.")
        denuncia = self.get_object()
        s = MudarStatusSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        servicos.mudar_status(denuncia, autor=request.user, **s.validated_data)
        return Response(self.get_serializer(denuncias_visiveis(request.user).get(pk=denuncia.pk)).data)


class FotoDenunciaView(APIView):
    """Foto de denúncia (arquivo privado): só o próprio denunciante e o fiscal do município."""

    permission_classes = [EhCidadaoOuFiscal]

    def get(self, request, pk):
        foto = FotoDenuncia.objects.filter(pk=pk, denuncia__in=denuncias_visiveis(request.user)).first()
        if not foto:
            raise Http404
        resp = FileResponse(foto.arquivo.open("rb"))
        resp["Cache-Control"] = "private, no-store"
        resp["X-Content-Type-Options"] = "nosniff"
        return resp
