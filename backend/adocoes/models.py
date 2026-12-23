from django.conf import settings
from django.db import models
from django.db.models import Q


class PedidoAdocao(models.Model):
    """
    Pedido de adoção. Quando concluído, ELE É o registro da adoção (os marcos de
    acompanhamento apontam para cá). Máquina de estados em docs/05-fluxos.md e as
    transições em adocoes/servicos.py.
    """

    class Status(models.TextChoices):
        NOVO = "novo", "Novo"
        EM_ANALISE = "em_analise", "Em análise"
        APROVADO = "aprovado", "Aprovado"
        RECUSADO = "recusado", "Recusado"
        CANCELADO = "cancelado", "Cancelado"
        CONCLUIDO = "concluido", "Adoção concluída"

    ABERTOS = (Status.NOVO, Status.EM_ANALISE, Status.APROVADO)

    class Moradia(models.TextChoices):
        CASA = "casa", "Casa"
        APARTAMENTO = "apartamento", "Apartamento"

    class Imovel(models.TextChoices):
        PROPRIO = "proprio", "Próprio"
        ALUGADO = "alugado", "Alugado"

    protocolo = models.CharField(max_length=20, unique=True, editable=False)
    # PROTECT: cão e adotante com pedido não podem ser apagados (é histórico de adoção).
    cao = models.ForeignKey("caes.Cao", on_delete=models.PROTECT, related_name="pedidos", verbose_name="cão")
    adotante = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.PROTECT, related_name="pedidos")
    municipio = models.ForeignKey(
        "municipios.Municipio", on_delete=models.PROTECT, related_name="+", verbose_name="município onde mora"
    )
    moradia = models.CharField(max_length=15, choices=Moradia.choices)
    imovel = models.CharField("imóvel", max_length=10, choices=Imovel.choices)
    tem_quintal = models.BooleanField(default=False)
    outros_animais = models.CharField(max_length=200, blank=True)
    motivo = models.TextField()
    status = models.CharField(max_length=12, choices=Status.choices, default=Status.NOVO)
    motivo_recusa = models.CharField(max_length=300, blank=True)
    # SET_NULL: a decisão continua registrada se a conta do membro da ONG for removida.
    decidido_por = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True, related_name="+"
    )
    criado_em = models.DateTimeField(auto_now_add=True)
    decidido_em = models.DateTimeField(null=True, blank=True)
    concluido_em = models.DateTimeField(null=True, blank=True)

    class Meta:
        verbose_name = "pedido de adoção"
        verbose_name_plural = "pedidos de adoção"
        ordering = ["-criado_em"]
        constraints = [
            # Um cidadão não pode ter dois pedidos ABERTOS para o mesmo cão.
            models.UniqueConstraint(
                fields=["cao", "adotante"], condition=Q(status__in=["novo", "em_analise", "aprovado"]),
                name="um_pedido_aberto_por_cao_e_adotante",
            ),
            # Só um pedido aprovado (aguardando retirada) por cão.
            models.UniqueConstraint(fields=["cao"], condition=Q(status="aprovado"), name="um_aprovado_por_cao"),
            # Só uma adoção concluída por cão (devolução está fora do piloto).
            models.UniqueConstraint(fields=["cao"], condition=Q(status="concluido"), name="uma_adocao_por_cao"),
        ]

    def __str__(self):
        return f"{self.protocolo} — {self.cao.nome}"

    @property
    def aberto(self) -> bool:
        return self.status in self.ABERTOS
