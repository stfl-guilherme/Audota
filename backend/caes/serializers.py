"""
Serializers dos cães.

O JSON tem a mesma FORMA do tipo Cao do frontend (src/domain/types.ts): pelagem, castração,
vermífugo, comportamento e interno vêm agrupados. No banco esses campos são "achatados"
(pelagem_cor, pelagem_tipo...). O truque é `source="*"`: o sub-serializer recebe o objeto
inteiro na leitura e, na escrita, devolve os campos achatados direto para o cão.

REGRA DE OURO: CaoPublicoSerializer NUNCA pode ter `interno` nem campos interno_*.
A lista de campos é fechada (sem "__all__") e há teste em caes/tests.py.
"""
from django.utils import timezone
from rest_framework import serializers

from municipios.models import Municipio

from .models import Cao, EventoHistorico, FotoCao, Vacina
from .servicos import SITUACOES_MANUAIS, atualizar_cao, criar_cao

C = Cao


class PelagemSerializer(serializers.Serializer):
    cor = serializers.CharField(source="pelagem_cor", max_length=60)
    cor_hex = serializers.RegexField(r"^#[0-9A-Fa-f]{6}$", source="pelagem_cor_hex",
                                     error_messages={"invalid": "Use uma cor no formato #RRGGBB."})
    tipo = serializers.ChoiceField(C.PelagemTipo.choices, source="pelagem_tipo")
    queda = serializers.ChoiceField(C.Queda.choices, source="pelagem_queda")


class CastracaoSerializer(serializers.Serializer):
    data = serializers.DateField(source="castracao_data", allow_null=True, required=False)
    motivo_pendente = serializers.CharField(source="castracao_motivo_pendente", allow_blank=True, required=False,
                                            max_length=200)


class VermifugoSerializer(serializers.Serializer):
    ultima = serializers.DateField(source="vermifugo_ultima", allow_null=True, required=False)
    proxima = serializers.DateField(source="vermifugo_proxima", allow_null=True, required=False)


class ComportamentoSerializer(serializers.Serializer):
    temperamento = serializers.ListField(child=serializers.CharField(max_length=40), max_length=10)
    criancas = serializers.ChoiceField(C.Convivio.choices, source="convive_criancas")
    caes = serializers.ChoiceField(C.Convivio.choices, source="convive_caes")
    gatos = serializers.ChoiceField(C.Convivio.choices, source="convive_gatos")
    energia = serializers.IntegerField(min_value=1, max_value=3)
    moradia = serializers.ChoiceField(C.Moradia.choices, source="moradia_ideal")
    observacoes = serializers.CharField(source="observacoes_comportamento", allow_blank=True, required=False)


class InternoSerializer(serializers.Serializer):
    """Dados que só a ONG dona do cão vê (LGPD: dados de terceiros que resgataram/entregaram)."""

    como_chegou = serializers.ChoiceField(C.ComoChegou.choices, source="interno_como_chegou")
    local_encontrado = serializers.CharField(source="interno_local_encontrado", allow_blank=True, required=False, max_length=200)
    resgatado_por = serializers.CharField(source="interno_resgatado_por", allow_blank=True, required=False, max_length=120)
    contato_resgate = serializers.CharField(source="interno_contato_resgate", allow_blank=True, required=False, max_length=60)
    estado_chegada = serializers.ChoiceField(C.EstadoChegada.choices, source="interno_estado_chegada")
    baia = serializers.CharField(source="interno_baia", allow_blank=True, required=False, max_length=40)
    observacoes_internas = serializers.CharField(source="interno_observacoes", allow_blank=True, required=False)


class VacinaSerializer(serializers.ModelSerializer):
    class Meta:
        model = Vacina
        fields = ["id", "nome", "dose", "aplicada_em", "prevista", "veterinario"]
        read_only_fields = ["id"]


class FotoSerializer(serializers.ModelSerializer):
    arquivo = serializers.SerializerMethodField()

    class Meta:
        model = FotoCao
        fields = ["id", "arquivo", "posicao", "principal"]

    def get_arquivo(self, f):
        # URL relativa (/media/...): funciona com o proxy do Vite e com front e API na mesma origem.
        return f.arquivo.url


class EventoSerializer(serializers.ModelSerializer):
    class Meta:
        model = EventoHistorico
        fields = ["id", "data", "tipo", "descricao", "responsavel"]
        read_only_fields = ["id"]
        extra_kwargs = {"data": {"required": False}}


class CaoPublicoSerializer(serializers.ModelSerializer):
    """Vitrine e ficha pública. Somente leitura."""

    pelagem = PelagemSerializer(source="*", read_only=True)
    castracao = CastracaoSerializer(source="*", read_only=True)
    vermifugo = VermifugoSerializer(source="*", read_only=True)
    comportamento = ComportamentoSerializer(source="*", read_only=True)
    municipio = serializers.SlugRelatedField(slug_field="nome", read_only=True)
    instituicao_id = serializers.IntegerField(read_only=True)
    vacinas = VacinaSerializer(many=True, read_only=True)
    historico = EventoSerializer(many=True, read_only=True)
    fotos = FotoSerializer(many=True, read_only=True)
    foto = serializers.SerializerMethodField()

    class Meta:
        model = Cao
        # Lista FECHADA. Nada de interno_* aqui.
        fields = [
            "id", "codigo", "nome", "sexo", "porte", "nascimento", "idade_aproximada", "peso_kg", "microchip",
            "raca_provavel", "avaliado_por", "tamanho_adulto_esperado", "pelagem", "orelhas", "cauda", "olhos",
            "sinais_particulares", "sensibilidades", "municipio", "instituicao_id", "situacao", "castrado",
            "castracao", "vacinas", "vermifugo", "doencas", "cuidados_especiais", "deficiencias", "comportamento",
            "historico", "foto", "fotos", "cadastrado_em", "adotado_em",
        ]
        read_only_fields = fields

    def get_foto(self, cao):
        f = cao.foto_principal
        return {"arquivo": f.arquivo.url, "posicao": f.posicao} if f else None

    def to_representation(self, cao):
        dados = super().to_representation(cao)
        dados["peso_kg"] = float(cao.peso_kg)  # o front espera número, não texto
        return dados


class CaoInstituicaoSerializer(CaoPublicoSerializer):
    """Para a ONG dona do cão: tudo do público + `interno`, e com escrita."""

    pelagem = PelagemSerializer(source="*")
    castracao = CastracaoSerializer(source="*", required=False)
    vermifugo = VermifugoSerializer(source="*", required=False)
    comportamento = ComportamentoSerializer(source="*")
    interno = InternoSerializer(source="*", required=False)
    vacinas = VacinaSerializer(many=True, required=False)
    municipio = serializers.SlugRelatedField(slug_field="nome", queryset=Municipio.objects.ativos(), required=False)
    situacao = serializers.ChoiceField(C.Situacao.choices, required=False)
    sensibilidades = serializers.ListField(child=serializers.CharField(max_length=60), required=False, max_length=20)
    doencas = serializers.ListField(child=serializers.CharField(max_length=120), required=False, max_length=20)

    class Meta(CaoPublicoSerializer.Meta):
        fields = CaoPublicoSerializer.Meta.fields + ["interno"]
        read_only_fields = ["id", "codigo", "instituicao_id", "historico", "foto", "fotos", "cadastrado_em", "adotado_em"]

    def validate_nascimento(self, valor):
        if valor > timezone.localdate():
            raise serializers.ValidationError("A data de nascimento não pode ser no futuro.")
        return valor

    def validate_peso_kg(self, valor):
        if valor <= 0:
            raise serializers.ValidationError("Informe um peso maior que zero.")
        return valor

    def validate_situacao(self, valor):
        atual = self.instance.situacao if self.instance else None
        if valor == atual:
            return valor
        # "Em adoção" e "adotado" são consequência dos pedidos (docs/01-decisoes.md T19).
        if atual in (C.Situacao.EM_ADOCAO, C.Situacao.ADOTADO):
            raise serializers.ValidationError(
                "A situação deste cão é controlada pelos pedidos de adoção. Resolva os pedidos primeiro.")
        if valor not in SITUACOES_MANUAIS:
            raise serializers.ValidationError("Escolha entre Disponível e Em tratamento.")
        return valor

    def validate(self, dados):
        if dados.get("castrado") is False and "castracao_data" in dados:
            dados["castracao_data"] = None
        return dados

    def create(self, dados):
        vacinas = [dict(v) for v in dados.pop("vacinas", [])]
        usuario = self.context["request"].user
        return criar_cao(dados, vacinas, instituicao=usuario.instituicao, usuario=usuario)

    def update(self, cao, dados):
        vacinas = [dict(v) for v in dados.pop("vacinas")] if "vacinas" in dados else None
        return atualizar_cao(cao, dados, vacinas, usuario=self.context["request"].user)


class FotoUploadSerializer(serializers.Serializer):
    # FileField (não ImageField): a validação completa, com mensagens claras (ex.: HEIC), é a de
    # core.arquivos.validar_imagem, chamada na view antes da limpeza de metadados.
    arquivo = serializers.FileField()
    posicao = serializers.RegexField(r"^\d{1,3}% \d{1,3}%$", required=False, default="50% 50%")
    principal = serializers.BooleanField(required=False, default=False)


class FotoEdicaoSerializer(serializers.ModelSerializer):
    class Meta:
        model = FotoCao
        fields = ["posicao", "principal"]
