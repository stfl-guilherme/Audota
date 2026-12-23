from rest_framework import serializers
from rest_framework.generics import ListAPIView
from rest_framework.permissions import AllowAny

from .models import Municipio


class MunicipioSerializer(serializers.ModelSerializer):
    class Meta:
        model = Municipio
        fields = ["id", "nome", "slug", "uf"]


class MunicipiosAtivosView(ListAPIView):
    """Só municípios ATIVOS: a interface nunca oferece os inativos (no piloto, só São João do Polêsine)."""

    permission_classes = [AllowAny]
    serializer_class = MunicipioSerializer
    queryset = Municipio.objects.ativos()
