from rest_framework import serializers

from caes.models import Cao
from contas.serializers import validar_versao
from municipios.models import Municipio

from .models import PedidoAdocao
from .servicos import termo_desatualizado, versao_termo_aceita


def resumo_cao(cao):
    f = cao.foto_principal
    return {"id": cao.id, "codigo": cao.codigo, "nome": cao.nome,
            "foto": {"arquivo": f.arquivo.url, "posicao": f.posicao} if f else None}


class PedidoSerializer(serializers.ModelSerializer):
    """
    Leitura de pedido. `adotante_contato` (e-mail, telefone, CPF MASCARADO) só aparece quando
    quem pede é a ONG dona do cão (contexto `para_instituicao`): o cidadão já sabe os próprios dados.
    """

    cao = serializers.SerializerMethodField()
    adotante = serializers.CharField(source="adotante.nome", read_only=True)
    municipio = serializers.SlugRelatedField(slug_field="nome", read_only=True)
    concluido_por = serializers.CharField(source="concluido_por.nome", read_only=True, default=None)
    versao_termo_aceita = serializers.SerializerMethodField()
    # True quando o Termo de Adoção mudou depois do aceite: a ONG não conclui até o novo aceite.
    termo_desatualizado = serializers.SerializerMethodField()

    class Meta:
        model = PedidoAdocao
        fields = ["id", "protocolo", "cao_id", "cao", "adotante", "municipio", "moradia", "imovel", "tem_quintal",
                  "outros_animais", "motivo", "status", "motivo_recusa", "criado_em", "decidido_em", "concluido_em",
                  "data_entrega", "concluido_por", "retornou_da_espera_em", "versao_termo_aceita",
                  "termo_desatualizado"]
        read_only_fields = fields

    def get_versao_termo_aceita(self, p):
        return versao_termo_aceita(p)

    def get_termo_desatualizado(self, p):
        return p.aberto and termo_desatualizado(p)

    def get_cao(self, p):
        return resumo_cao(p.cao)

    def to_representation(self, p):
        dados = super().to_representation(p)
        if self.context.get("para_instituicao"):
            a = p.adotante
            dados["adotante_contato"] = {"nome": a.nome, "email": a.email, "telefone": a.telefone,
                                         "cpf_mascarado": a.cpf_mascarado}
        return dados


class NovoPedidoSerializer(serializers.Serializer):
    cao_id = serializers.PrimaryKeyRelatedField(
        source="cao", queryset=Cao.objects.filter(instituicao__ativa=True, municipio__ativo=True),
        error_messages={"does_not_exist": "Cão não encontrado."})
    # Só municípios ativos (docs/PENDENCIAS.md P12).
    municipio = serializers.SlugRelatedField(slug_field="nome", queryset=Municipio.objects.ativos(),
                                             error_messages={"does_not_exist": "Município não atendido no piloto."})
    moradia = serializers.ChoiceField(PedidoAdocao.Moradia.choices)
    imovel = serializers.ChoiceField(PedidoAdocao.Imovel.choices)
    tem_quintal = serializers.BooleanField(default=False)
    outros_animais = serializers.CharField(allow_blank=True, required=False, max_length=200, default="")
    motivo = serializers.CharField(min_length=10, max_length=2000)
    aceite_termo_adocao = serializers.CharField()
    aceite_politica_privacidade = serializers.CharField()

    def validate_aceite_termo_adocao(self, v):
        return validar_versao("termo_adocao", v)

    def validate_aceite_politica_privacidade(self, v):
        return validar_versao("politica_privacidade", v)


class ConclusaoSerializer(serializers.Serializer):
    """A ONG informa o dia da entrega (padrão: hoje). As regras de data ficam no serviço."""

    data_entrega = serializers.DateField(required=False, allow_null=True)


class AceiteTermoSerializer(serializers.Serializer):
    aceite_termo_adocao = serializers.CharField()

    def validate_aceite_termo_adocao(self, v):
        return validar_versao("termo_adocao", v)
