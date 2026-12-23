from django.db import models


class Instituicao(models.Model):
    """
    Quem cuida dos cães (no piloto: uma ONG). Todos os membros (contas.Usuario com papel
    "instituicao" e este vínculo) têm a MESMA permissão: não há hierarquia dentro da ONG.
    """

    class Tipo(models.TextChoices):
        ABRIGO = "abrigo", "Abrigo"
        ONG = "ong", "ONG"
        PROTETOR = "protetor", "Protetor independente"
        PREFEITURA = "prefeitura", "Prefeitura"

    nome = models.CharField(max_length=120)
    tipo = models.CharField(max_length=20, choices=Tipo.choices, default=Tipo.ONG)
    # PROTECT: não deixa apagar um município que tenha instituição.
    municipio = models.ForeignKey("municipios.Municipio", on_delete=models.PROTECT, related_name="instituicoes")
    responsavel = models.CharField("responsável", max_length=120, blank=True)
    telefone = models.CharField(max_length=20, blank=True)
    email = models.EmailField("e-mail", blank=True, help_text="Recebe avisos de novos pedidos e de acompanhamentos atrasados.")
    ativa = models.BooleanField(default=True)

    class Meta:
        verbose_name = "instituição"
        verbose_name_plural = "instituições"
        ordering = ["nome"]

    def __str__(self):
        return self.nome
