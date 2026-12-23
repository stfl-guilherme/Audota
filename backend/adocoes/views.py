from django.utils import timezone
from rest_framework import mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework.views import APIView

from contas.models import Usuario
from contas.permissoes import EhCidadaoOuInstituicao, EhInstituicaoOuFiscal
from core.utils import ip_da_requisicao

from . import servicos
from .models import PedidoAdocao
from .serializers import AceiteTermoSerializer, ConclusaoSerializer, NovoPedidoSerializer, PedidoSerializer


class PedidosViewSet(mixins.ListModelMixin, mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    """
    Pedidos de adoção.
    - Cidadão: só os PRÓPRIOS pedidos (o de outra pessoa responde 404).
    - Instituição: só os pedidos dos cães da SUA ONG.
    Cada ação confere também o papel: a ONG não cria pedido; o cidadão não aprova.
    """

    permission_classes = [EhCidadaoOuInstituicao]
    serializer_class = PedidoSerializer

    def _eh_ong(self):
        return self.request.user.papel == Usuario.Papel.INSTITUICAO

    def get_queryset(self):
        qs = (PedidoAdocao.objects.select_related("cao", "adotante", "municipio", "concluido_por")
              .prefetch_related("cao__fotos", "consentimentos"))
        u = self.request.user
        if self._eh_ong():
            return qs.filter(cao__instituicao_id=u.instituicao_id)
        return qs.filter(adotante=u)

    def get_serializer_context(self):
        return {**super().get_serializer_context(), "para_instituicao": self._eh_ong()}

    def _so(self, papel):
        if self.request.user.papel != papel:
            raise PermissionDenied("Esta ação não é permitida para o seu perfil.")

    def _executar(self, funcao, *args, **kwargs):
        """Roda a transição e traduz as exceções de regra de negócio em respostas HTTP."""
        try:
            pedido = funcao(*args, **kwargs)
        except servicos.TransicaoInvalida as e:
            return Response({"detail": str(e)}, status=status.HTTP_409_CONFLICT)
        except servicos.RegraViolada as e:
            return Response({"detail": str(e)}, status=status.HTTP_400_BAD_REQUEST)
        pedido.refresh_from_db()
        return Response(self.get_serializer(pedido).data)

    def create(self, request):
        self._so(Usuario.Papel.CIDADAO)
        s = NovoPedidoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        d = dict(s.validated_data)
        cao = d.pop("cao")
        versoes = {"versao_termo": d.pop("aceite_termo_adocao"), "versao_privacidade": d.pop("aceite_politica_privacidade")}
        resp = self._executar(servicos.criar_pedido, adotante=request.user, cao=cao, dados=d,
                              ip=ip_da_requisicao(request), **versoes)
        if resp.status_code == 200:
            resp.status_code = status.HTTP_201_CREATED
        return resp

    @action(detail=True, methods=["post"])
    def analisar(self, request, pk=None):
        self._so(Usuario.Papel.INSTITUICAO)
        return self._executar(servicos.analisar, self.get_object(), request.user)

    @action(detail=True, methods=["post"])
    def aprovar(self, request, pk=None):
        self._so(Usuario.Papel.INSTITUICAO)
        return self._executar(servicos.aprovar, self.get_object(), request.user)

    @action(detail=True, methods=["post"])
    def recusar(self, request, pk=None):
        self._so(Usuario.Papel.INSTITUICAO)
        return self._executar(servicos.recusar, self.get_object(), request.user, str(request.data.get("motivo", "")))

    @action(detail=True, methods=["post"])
    def cancelar(self, request, pk=None):
        self._so(Usuario.Papel.CIDADAO)
        return self._executar(servicos.cancelar, self.get_object())

    @action(detail=True, methods=["post"], url_path="aceitar-termo")
    def aceitar_termo(self, request, pk=None):
        """O adotante aceita a versão atual do Termo de Adoção (quando ela mudou depois do pedido)."""
        self._so(Usuario.Papel.CIDADAO)
        s = AceiteTermoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return self._executar(servicos.aceitar_termo_atual, self.get_object(),
                              versao_termo=s.validated_data["aceite_termo_adocao"], ip=ip_da_requisicao(request))

    @action(detail=True, methods=["post"])
    def concluir(self, request, pk=None):
        """Só a ONG dona do cão conclui (D17); o queryset já esconde pedidos de outras ONGs (404)."""
        self._so(Usuario.Papel.INSTITUICAO)
        s = ConclusaoSerializer(data=request.data)
        s.is_valid(raise_exception=True)
        return self._executar(servicos.concluir, self.get_object(), request.user,
                              data_entrega=s.validated_data.get("data_entrega"))


class RelatorioAdocoesView(APIView):
    """Adoções concluídas no sistema (dados agregados, sem identificação do adotante)."""

    permission_classes = [EhInstituicaoOuFiscal]

    def get(self, request):
        qs = PedidoAdocao.objects.filter(status=PedidoAdocao.Status.CONCLUIDO).select_related("cao__municipio")
        return Response([
            {"data": (p.data_entrega or timezone.localdate(p.concluido_em)).isoformat(),
             "municipio": p.cao.municipio.nome,
             "dias_ate_adocao": max(0, ((p.data_entrega or timezone.localdate(p.concluido_em))
                                        - timezone.localdate(p.cao.cadastrado_em)).days)}
            for p in qs
        ])
