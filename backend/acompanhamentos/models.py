from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

from core.arquivos import armazenamento_privado, caminho_aleatorio


class MarcoAcompanhamento(models.Model):
    """
    Um dos 3 marcos obrigatórios do pós-adoção (1º mês, 6º mês, 1 ano). Criados
    automaticamente quando a adoção é concluída (acompanhamentos/servicos.py).

    A SITUAÇÃO não é gravada: é calculada a partir das datas (propriedade `situacao`).
    Assim ninguém precisa de um robô rodando para o marco "virar" atrasado.
    """

    class Tipo(models.TextChoices):
        MES_1 = "mes_1", "1º mês"
        MES_6 = "mes_6", "6º mês"
        ANO_1 = "ano_1", "1 ano"

    MESES = {Tipo.MES_1: 1, Tipo.MES_6: 6, Tipo.ANO_1: 12}

    class Situacao(models.TextChoices):
        AGUARDANDO = "aguardando", "Aguardando"
        PENDENTE = "pendente", "Pendente"
        ATRASADO = "atrasado", "Atrasado"
        ENTREGUE = "entregue", "Entregue"

    # PROTECT: o histórico de acompanhamento não some se alguém tentar apagar a adoção.
    adocao = models.ForeignKey(
        "adocoes.PedidoAdocao", on_delete=models.PROTECT, related_name="marcos", verbose_name="adoção"
    )
    tipo = models.CharField(max_length=10, choices=Tipo.choices)
    previsto_para = models.DateField()
    entregue_em = models.DateTimeField(null=True, blank=True)
    relato = models.TextField(blank=True)
    lembrete_enviado_em = models.DateTimeField(null=True, blank=True)
    aviso_atraso_enviado_em = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "marco de acompanhamento"
        verbose_name_plural = "marcos de acompanhamento"
        ordering = ["previsto_para", "id"]
        constraints = [models.UniqueConstraint(fields=["adocao", "tipo"], name="um_marco_por_tipo_por_adocao")]

    def __str__(self):
        return f"{self.get_tipo_display()} — {self.adocao}"

    @property
    def abre_em(self):
        """A partir de quando o adotante pode enviar (alguns dias antes da data prevista)."""
        return self.previsto_para - timedelta(days=settings.AUDOTA_ACOMPANHAMENTO_ANTECEDENCIA_DIAS)

    @property
    def atrasa_em(self):
        """Último dia antes de virar atrasado (tolerância depois da data prevista)."""
        return self.previsto_para + timedelta(days=settings.AUDOTA_ACOMPANHAMENTO_TOLERANCIA_DIAS)

    def situacao_em(self, hoje) -> str:
        if self.entregue_em:
            return self.Situacao.ENTREGUE
        if hoje > self.atrasa_em:
            return self.Situacao.ATRASADO
        if hoje >= self.abre_em:
            return self.Situacao.PENDENTE
        return self.Situacao.AGUARDANDO

    @property
    def situacao(self) -> str:
        return self.situacao_em(timezone.localdate())


class MidiaAcompanhamento(models.Model):
    class Tipo(models.TextChoices):
        IMAGEM = "imagem", "Imagem"
        VIDEO = "video", "Vídeo"

    marco = models.ForeignKey(MarcoAcompanhamento, on_delete=models.CASCADE, related_name="midias")
    # Armazenamento PRIVADO: foto da casa/família do adotante é dado pessoal.
    arquivo = models.FileField(upload_to=caminho_aleatorio("acompanhamentos"), storage=armazenamento_privado)
    tipo = models.CharField(max_length=10, choices=Tipo.choices)
    tamanho_bytes = models.PositiveBigIntegerField(default=0)
    enviado_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "foto/vídeo de acompanhamento"
        verbose_name_plural = "fotos e vídeos de acompanhamento"
        ordering = ["enviado_em", "id"]
