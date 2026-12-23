from django.contrib.auth.password_validation import validate_password
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from .cpf import cpf_valido, so_digitos
from .documentos import NOMES, VERSOES
from .models import Usuario


def validar_versao(documento: str, versao: str) -> str:
    """O front manda a versão do texto que MOSTROU. Se não for a vigente, a pessoa leu um texto velho."""
    if versao != VERSOES[documento]:
        raise serializers.ValidationError(
            f"O documento \"{NOMES[documento]}\" foi atualizado. Recarregue a página e leia a versão atual."
        )
    return versao


class CadastroSerializer(serializers.Serializer):
    nome = serializers.CharField(min_length=3, max_length=150)
    email = serializers.EmailField()
    senha = serializers.CharField(write_only=True, style={"input_type": "password"})
    cpf = serializers.CharField()
    telefone = serializers.CharField()
    aceite_termos_uso = serializers.CharField()
    aceite_politica_privacidade = serializers.CharField()

    def validate_email(self, valor):
        valor = valor.strip().lower()
        if Usuario.objects.filter(email__iexact=valor).exists():
            raise serializers.ValidationError("Já existe uma conta com este e-mail.")
        return valor

    def validate_cpf(self, valor):
        if not cpf_valido(valor):
            raise serializers.ValidationError("CPF inválido.")
        cpf = so_digitos(valor)
        if Usuario.objects.filter(cpf=cpf).exists():
            raise serializers.ValidationError("Já existe uma conta com este CPF.")
        return cpf

    def validate_telefone(self, valor):
        tel = so_digitos(valor)
        if not 10 <= len(tel) <= 11:
            raise serializers.ValidationError("Informe o telefone com DDD (10 ou 11 dígitos).")
        return tel

    def validate_aceite_termos_uso(self, v):
        return validar_versao("termos_uso", v)

    def validate_aceite_politica_privacidade(self, v):
        return validar_versao("politica_privacidade", v)

    def validate(self, dados):
        provisorio = Usuario(email=dados.get("email", ""), nome=dados.get("nome", ""))
        try:
            validate_password(dados["senha"], provisorio)
        except DjangoValidationError as e:
            raise serializers.ValidationError({"senha": list(e.messages)}) from e
        return dados


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    senha = serializers.CharField(style={"input_type": "password"})


class EuSerializer(serializers.ModelSerializer):
    """Dados da própria conta. CPF só mascarado (docs/01-decisoes.md T13)."""

    cpf_mascarado = serializers.CharField(read_only=True)
    instituicao = serializers.SerializerMethodField()
    municipio = serializers.SlugRelatedField(slug_field="nome", read_only=True)

    class Meta:
        model = Usuario
        fields = ["id", "nome", "email", "telefone", "cpf_mascarado", "papel", "nivel_verificacao",
                  "provedor_identidade", "instituicao", "municipio"]

    def get_instituicao(self, u):
        if not u.instituicao_id:
            return None
        i = u.instituicao
        return {"id": i.id, "nome": i.nome, "municipio": i.municipio.nome}


class RedefinirSenhaSerializer(serializers.Serializer):
    uid = serializers.CharField()
    token = serializers.CharField()
    senha = serializers.CharField(style={"input_type": "password"})
