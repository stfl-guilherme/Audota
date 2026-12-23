from django.conf import settings
from django.db import models
from django.db.models import Q

from core.arquivos import armazenamento_privado, caminho_aleatorio


class Denuncia(models.Model):
    """
    Denúncia de maus-tratos/abandono. NUNCA anônima (exigência da prefeitura, para coibir
    denúncias falsas): sempre tem denunciante, foto e localização.

    A identidade do denunciante só aparece para o FISCAL do município, e cada vez que ele a
    vê um AcessoDadosDenunciante é gravado (denuncias/views.py).
    """

    class Tipo(models.TextChoices):
        AGRESSAO = "agressao", "Agressão"
        ABANDONO = "abandono", "Abandono"
        ACORRENTADO = "acorrentado", "Animal acorrentado"
        SEM_AGUA_COMIDA = "sem_agua_comida", "Sem água ou comida"
        OUTRO = "outro", "Outro"

    class Status(models.TextChoices):
        RECEBIDA = "recebida", "Recebida"
        EM_ANALISE = "em_analise", "Em análise"
        VISTORIA = "vistoria", "Vistoria feita"
        RESOLVIDA = "resolvida", "Resolvida"
        # Para denúncia improcedente ou falsa (docs/01-decisoes.md T21).
        ARQUIVADA = "arquivada", "Arquivada"

    protocolo = models.CharField(max_length=20, unique=True, editable=False)
    # PROTECT: a denúncia não pode perder o autor (nunca é anônima).
    denunciante = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="denuncias")
    municipio = models.ForeignKey("municipios.Municipio", on_delete=models.PROTECT, related_name="denuncias")
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    endereco = models.CharField("endereço", max_length=200)
    referencia = models.CharField("ponto de referência", max_length=200, blank=True)
    latitude = models.DecimalField(max_digits=9, decimal_places=6)
    longitude = models.DecimalField(max_digits=9, decimal_places=6)
    descricao = models.TextField("descrição")
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.RECEBIDA)
    criado_em = models.DateTimeField(auto_now_add=True)
    atualizado_em = models.DateTimeField(auto_now=True)

    class Meta:
        verbose_name = "denúncia"
        ordering = ["-criado_em"]
        constraints = [
            models.CheckConstraint(condition=Q(latitude__gte=-90, latitude__lte=90), name="denuncia_latitude_valida"),
            models.CheckConstraint(
                condition=Q(longitude__gte=-180, longitude__lte=180), name="denuncia_longitude_valida"
            ),
        ]

    def __str__(self):
        return self.protocolo


class FotoDenuncia(models.Model):
    denuncia = models.ForeignKey(Denuncia, on_delete=models.CASCADE, related_name="fotos")
    # Armazenamento PRIVADO: só o denunciante e o fiscal do município podem ver.
    arquivo = models.ImageField(upload_to=caminho_aleatorio("denuncias"), storage=armazenamento_privado)
    enviado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "foto da denúncia"
        verbose_name_plural = "fotos das denúncias"
        ordering = ["id"]


class HistoricoDenuncia(models.Model):
    """Andamento. A nota é VISÍVEL ao denunciante (docs/PENDENCIAS.md P18)."""

    denuncia = models.ForeignKey(Denuncia, on_delete=models.CASCADE, related_name="historico")
    status = models.CharField(max_length=12, choices=Denuncia.Status.choices)
    nota = models.CharField(max_length=500)
    autor = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+")
    criado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "andamento da denúncia"
        verbose_name_plural = "andamentos das denúncias"
        ordering = ["criado_em", "id"]


class AcessoDadosDenunciante(models.Model):
    """
    LOG DE AUDITORIA: quem viu a identidade de um denunciante, quando e de onde.
    PROTECT nas duas FKs: o registro não pode desaparecer apagando a denúncia ou a conta.
    No Admin é somente leitura (denuncias/admin.py).
    """

    denuncia = models.ForeignKey(Denuncia, on_delete=models.PROTECT, related_name="acessos")
    usuario = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="+")
    acessado_em = models.DateTimeField(auto_now_add=True)
    ip = models.GenericIPAddressField("IP", null=True, blank=True)
    contexto = models.CharField(max_length=30, default="api_detalhe")

    class Meta:
        verbose_name = "acesso aos dados do denunciante"
        verbose_name_plural = "acessos aos dados do denunciante (auditoria)"
        ordering = ["-acessado_em"]

    def __str__(self):
        return f"{self.usuario} viu {self.denuncia} em {self.acessado_em:%d/%m/%Y %H:%M}"
