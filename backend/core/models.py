from django.db import models


class SequenciaProtocolo(models.Model):
    """
    Contador por prefixo e ano para gerar protocolos legíveis (ADO-2026-0001, DEN-2026-0001, CAO-2026-0001).

    Por que uma tabela e não "contar quantos existem + 1"? Porque com duas pessoas enviando ao
    mesmo tempo a contagem dá o mesmo número para as duas. Aqui a linha é travada com
    select_for_update() dentro de uma transação (veja core/protocolos.py).
    """

    prefixo = models.CharField(max_length=5)
    ano = models.PositiveIntegerField()
    ultimo = models.PositiveIntegerField(default=0)

    class Meta:
        verbose_name = "sequência de protocolo"
        verbose_name_plural = "sequências de protocolo"
        constraints = [models.UniqueConstraint(fields=["prefixo", "ano"], name="sequencia_unica_por_prefixo_ano")]

    def __str__(self):
        return f"{self.prefixo}-{self.ano}: {self.ultimo}"
