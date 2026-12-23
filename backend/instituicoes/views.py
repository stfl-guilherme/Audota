from rest_framework import serializers
from rest_framework.generics import ListAPIView, RetrieveAPIView
from rest_framework.permissions import AllowAny

from .models import Instituicao


class InstituicaoPublicaSerializer(serializers.ModelSerializer):
    """Dados institucionais (contato da ONG), que são públicos."""

    municipio = serializers.SlugRelatedField(slug_field="nome", read_only=True)

    class Meta:
        model = Instituicao
        fields = ["id", "nome", "tipo", "municipio", "responsavel", "telefone", "email"]


class InstituicoesView(ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = InstituicaoPublicaSerializer
    queryset = Instituicao.objects.filter(ativa=True).select_related("municipio")


class InstituicaoView(RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = InstituicaoPublicaSerializer
    queryset = Instituicao.objects.filter(ativa=True).select_related("municipio")
