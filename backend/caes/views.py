from datetime import timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.db import transaction
from django.db.models import ProtectedError, Q
from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.response import Response

from contas.permissoes import EhMembroInstituicao
from core import midia
from core.arquivos import validar_imagem

from .models import Cao, FotoCao
from .serializers import (
    CaoInstituicaoSerializer,
    CaoPublicoSerializer,
    EventoSerializer,
    FotoEdicaoSerializer,
    FotoSerializer,
    FotoUploadSerializer,
)
from .servicos import registrar_evento

VISIVEIS_NA_VITRINE = [Cao.Situacao.DISPONIVEL, Cao.Situacao.EM_ADOCAO]


def _com_relacionados(qs):
    # Evita uma consulta por cão para fotos, vacinas e histórico.
    return qs.select_related("municipio", "instituicao").prefetch_related("fotos", "vacinas", "historico")


def _filtrar_por_idade(qs, faixa):
    """Mesmas faixas do frontend (src/lib/regras.ts faixaIdade): filhote < 1 ano, adulto < 8, idoso 8+."""
    hoje = timezone.localdate()
    um_ano, oito_anos = hoje - timedelta(days=365), hoje - timedelta(days=8 * 365)
    if faixa == "filhote":
        return qs.filter(nascimento__gt=um_ano)
    if faixa == "adulto":
        return qs.filter(nascimento__lte=um_ano, nascimento__gt=oito_anos)
    if faixa == "idoso":
        return qs.filter(nascimento__lte=oito_anos)
    return qs


class CaesPublicosViewSet(viewsets.ReadOnlyModelViewSet):
    """
    Vitrine e ficha pública (sem login). Usa SEMPRE o serializer público, mesmo para a ONG:
    a ONG vê os dados internos pela rota /api/instituicao/caes/.
    """

    permission_classes = [AllowAny]
    serializer_class = CaoPublicoSerializer
    lookup_field = "codigo"

    def get_queryset(self):
        p = self.request.query_params
        qs = _com_relacionados(Cao.objects.filter(instituicao__ativa=True, municipio__ativo=True))
        # No detalhe, qualquer situação (a ficha de um cão adotado continua acessível pelo link).
        if self.action == "list" and p.get("incluir_indisponiveis") not in ("1", "true"):
            qs = qs.filter(situacao__in=VISIVEIS_NA_VITRINE)
        if p.get("porte"):
            qs = qs.filter(porte=p["porte"])
        if p.get("municipio"):
            qs = qs.filter(municipio__nome=p["municipio"])
        if p.get("instituicao"):
            qs = qs.filter(instituicao_id=p["instituicao"])
        if p.get("idade"):
            qs = _filtrar_por_idade(qs, p["idade"])
        if busca := p.get("busca", "").strip():
            qs = qs.filter(Q(nome__icontains=busca) | Q(raca_provavel__icontains=busca)
                           | Q(pelagem_cor__icontains=busca) | Q(codigo__icontains=busca))
        return qs


class CaesInstituicaoViewSet(viewsets.ModelViewSet):
    """CRUD dos cães pela ONG. O queryset só contém cães da instituição de quem pede (outra ONG -> 404)."""

    permission_classes = [EhMembroInstituicao]
    serializer_class = CaoInstituicaoSerializer
    parser_classes = [JSONParser, MultiPartParser, FormParser]
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        qs = _com_relacionados(Cao.objects.filter(instituicao_id=self.request.user.instituicao_id))
        if codigo := self.request.query_params.get("codigo"):
            qs = qs.filter(codigo=codigo)
        return qs

    def destroy(self, request, *args, **kwargs):
        cao = self.get_object()
        try:
            with transaction.atomic():
                for f in cao.fotos.all():
                    f.arquivo.delete(save=False)
                cao.delete()
        except ProtectedError:
            # Cão com pedido de adoção é histórico: não pode sumir (FK PROTECT em PedidoAdocao.cao).
            return Response({"detail": "Este cão tem pedidos de adoção e não pode ser excluído."},
                            status=status.HTTP_409_CONFLICT)
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"], parser_classes=[MultiPartParser, FormParser])
    def fotos(self, request, pk=None):
        cao = self.get_object()
        s = FotoUploadSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        arquivo = s.validated_data["arquivo"]
        try:
            validar_imagem(arquivo)
            arquivo = midia.limpar(arquivo, "imagem")  # sem EXIF/GPS antes de salvar (docs/06-lgpd.md)
        except DjangoValidationError as e:
            raise ValidationError({"arquivo": e.messages}) from e
        with transaction.atomic():
            # A primeira foto vira principal automaticamente; se esta for principal, as outras deixam de ser.
            principal = s.validated_data["principal"] or not cao.fotos.exists()
            if principal:
                cao.fotos.update(principal=False)
            foto = FotoCao.objects.create(cao=cao, arquivo=arquivo, posicao=s.validated_data["posicao"],
                                          principal=principal, enviado_por=request.user)
        return Response(FotoSerializer(foto).data, status=status.HTTP_201_CREATED)

    @action(detail=True, methods=["post"])
    def eventos(self, request, pk=None):
        """Evento manual na linha do tempo (ex.: resgate, início de tratamento)."""
        cao = self.get_object()
        s = EventoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        ev = registrar_evento(cao, s.validated_data["tipo"], s.validated_data["descricao"],
                              responsavel=s.validated_data.get("responsavel", ""), usuario=request.user,
                              data=s.validated_data.get("data"), automatico=False)
        return Response(EventoSerializer(ev).data, status=status.HTTP_201_CREATED)


class FotosInstituicaoViewSet(mixins.UpdateModelMixin, mixins.DestroyModelMixin, viewsets.GenericViewSet):
    permission_classes = [EhMembroInstituicao]
    serializer_class = FotoEdicaoSerializer
    http_method_names = ["patch", "delete"]

    def get_queryset(self):
        return FotoCao.objects.filter(cao__instituicao_id=self.request.user.instituicao_id)

    @transaction.atomic
    def perform_update(self, serializer):
        if serializer.validated_data.get("principal"):
            serializer.instance.cao.fotos.exclude(pk=serializer.instance.pk).update(principal=False)
        serializer.save()

    @transaction.atomic
    def perform_destroy(self, foto):
        cao, era_principal = foto.cao, foto.principal
        foto.arquivo.delete(save=False)
        foto.delete()
        if era_principal and (outra := cao.fotos.first()):
            outra.principal = True
            outra.save(update_fields=["principal"])

