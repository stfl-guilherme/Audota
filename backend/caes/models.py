from django.conf import settings
from django.db import models
from django.db.models import Q

from core.arquivos import caminho_aleatorio


class Cao(models.Model):
    """
    A ficha "RH do cão". Espelha o tipo Cao de src/domain/types.ts.

    ATENÇÃO aos campos interno_*: são dados que SÓ a ONG dona do cão pode ver (onde foi
    encontrado, quem resgatou, contato, baia...). O serializer público usa uma lista fechada
    de campos e há teste garantindo que nada interno vaza (caes/tests.py).
    """

    class Sexo(models.TextChoices):
        MACHO = "macho", "Macho"
        FEMEA = "femea", "Fêmea"

    class Porte(models.TextChoices):
        PEQUENO = "pequeno", "Pequeno"
        MEDIO = "medio", "Médio"
        GRANDE = "grande", "Grande"

    class Situacao(models.TextChoices):
        DISPONIVEL = "disponivel", "Disponível"
        TRATAMENTO = "tratamento", "Em tratamento"
        EM_ADOCAO = "em_adocao", "Em processo de adoção"
        ADOTADO = "adotado", "Adotado"

    class Convivio(models.TextChoices):
        SIM = "sim", "Sim"
        NAO = "nao", "Não"
        NAO_TESTADO = "nao_testado", "Não testado"

    class AvaliadoPor(models.TextChoices):
        CUIDADOR = "cuidador", "Cuidador"
        VETERINARIO = "veterinario", "Veterinário"

    class PelagemTipo(models.TextChoices):
        CURTA = "curta", "Curta"
        LONGA = "longa", "Longa"
        DURA = "dura", "Dura"
        ENCARACOLADA = "encaracolada", "Encaracolada"

    class Queda(models.TextChoices):
        POUCA = "pouca", "Pouca"
        MEDIA = "media", "Média"
        MUITA = "muita", "Muita"

    class Orelhas(models.TextChoices):
        EM_PE = "em_pe", "Em pé"
        CAIDAS = "caidas", "Caídas"

    class Cauda(models.TextChoices):
        LONGA = "longa", "Longa"
        CURTA = "curta", "Curta"

    class Moradia(models.TextChoices):
        APARTAMENTO = "apartamento", "Apartamento"
        QUINTAL = "quintal", "Casa com quintal"
        AMBOS = "ambos", "Casa ou apartamento"

    class ComoChegou(models.TextChoices):
        RESGATADO = "resgatado_na_rua", "Resgatado na rua"
        ENTREGUE = "entregue_pelo_tutor", "Entregue pelo tutor"
        TRANSFERIDO = "transferido", "Transferido de outro abrigo"

    class EstadoChegada(models.TextChoices):
        SAUDAVEL = "saudavel", "Saudável"
        MACHUCADO = "machucado", "Machucado"
        DESNUTRIDO = "desnutrido", "Desnutrido"

    # --- identificação
    codigo = models.CharField("código", max_length=20, unique=True, editable=False)
    nome = models.CharField(max_length=60)
    sexo = models.CharField(max_length=10, choices=Sexo.choices)
    porte = models.CharField(max_length=10, choices=Porte.choices)
    nascimento = models.DateField()
    idade_aproximada = models.BooleanField(default=True)
    peso_kg = models.DecimalField("peso (kg)", max_digits=5, decimal_places=2)
    microchip = models.CharField(max_length=40, blank=True)
    raca_provavel = models.CharField("raça provável", max_length=120, default="SRD")
    avaliado_por = models.CharField(max_length=15, choices=AvaliadoPor.choices, default=AvaliadoPor.CUIDADOR)
    tamanho_adulto_esperado = models.CharField(max_length=10, choices=Porte.choices, blank=True)

    # --- aparência
    pelagem_cor = models.CharField(max_length=60)
    pelagem_cor_hex = models.CharField(max_length=7, default="#D98A3A", help_text="Cor usada no retrato ilustrado.")
    pelagem_tipo = models.CharField(max_length=15, choices=PelagemTipo.choices, default=PelagemTipo.CURTA)
    pelagem_queda = models.CharField(max_length=10, choices=Queda.choices, default=Queda.POUCA)
    orelhas = models.CharField(max_length=10, choices=Orelhas.choices, default=Orelhas.CAIDAS)
    cauda = models.CharField(max_length=10, choices=Cauda.choices, default=Cauda.LONGA)
    olhos = models.CharField(max_length=40, blank=True)
    sinais_particulares = models.CharField(max_length=200, blank=True)
    sensibilidades = models.JSONField(default=list, blank=True)

    # --- saúde
    castrado = models.BooleanField(default=False)
    castracao_data = models.DateField(null=True, blank=True)
    castracao_motivo_pendente = models.CharField(max_length=200, blank=True)
    vermifugo_ultima = models.DateField("vermífugo (última)", null=True, blank=True)
    vermifugo_proxima = models.DateField("vermífugo (próxima)", null=True, blank=True)
    doencas = models.JSONField("doenças", default=list, blank=True)
    cuidados_especiais = models.CharField(max_length=300, blank=True)
    deficiencias = models.CharField("deficiências", max_length=300, blank=True)

    # --- comportamento
    temperamento = models.JSONField(default=list, blank=True)
    convive_criancas = models.CharField(max_length=12, choices=Convivio.choices, default=Convivio.NAO_TESTADO)
    convive_caes = models.CharField(max_length=12, choices=Convivio.choices, default=Convivio.NAO_TESTADO)
    convive_gatos = models.CharField(max_length=12, choices=Convivio.choices, default=Convivio.NAO_TESTADO)
    energia = models.PositiveSmallIntegerField(default=2, help_text="1 = baixa, 2 = média, 3 = alta")
    moradia_ideal = models.CharField(max_length=12, choices=Moradia.choices, default=Moradia.AMBOS)
    observacoes_comportamento = models.TextField(blank=True)

    # --- vínculos e situação
    # PROTECT: não se apaga ONG/município que tenha cães cadastrados.
    instituicao = models.ForeignKey("instituicoes.Instituicao", on_delete=models.PROTECT, related_name="caes")
    municipio = models.ForeignKey("municipios.Municipio", on_delete=models.PROTECT, related_name="caes")
    situacao = models.CharField("situação", max_length=12, choices=Situacao.choices, default=Situacao.DISPONIVEL)
    cadastrado_em = models.DateTimeField(auto_now_add=True)
    adotado_em = models.DateTimeField(null=True, blank=True)

    # --- INTERNO (só a ONG dona do cão vê)
    interno_como_chegou = models.CharField(max_length=25, choices=ComoChegou.choices, default=ComoChegou.RESGATADO)
    interno_local_encontrado = models.CharField(max_length=200, blank=True)
    interno_resgatado_por = models.CharField(max_length=120, blank=True)
    interno_contato_resgate = models.CharField(max_length=60, blank=True)
    interno_estado_chegada = models.CharField(max_length=12, choices=EstadoChegada.choices, default=EstadoChegada.SAUDAVEL)
    interno_baia = models.CharField(max_length=40, blank=True)
    interno_observacoes = models.TextField(blank=True)

    class Meta:
        verbose_name = "cão"
        verbose_name_plural = "cães"
        ordering = ["-cadastrado_em"]
        constraints = [
            models.CheckConstraint(condition=Q(energia__gte=1, energia__lte=3), name="cao_energia_1_a_3"),
            models.CheckConstraint(condition=Q(peso_kg__gt=0), name="cao_peso_positivo"),
        ]

    def __str__(self):
        return f"{self.nome} ({self.codigo})"

    @property
    def foto_principal(self):
        # Usa a lista já carregada (prefetch_related) para não fazer uma consulta por cão.
        fotos = list(self.fotos.all())
        return next((f for f in fotos if f.principal), fotos[0] if fotos else None)


class FotoCao(models.Model):
    # CASCADE: a foto não tem sentido sem o cão.
    cao = models.ForeignKey(Cao, on_delete=models.CASCADE, related_name="fotos")
    # Armazenamento padrão = PÚBLICO (fotos de cães aparecem na vitrine).
    arquivo = models.ImageField(upload_to=caminho_aleatorio("caes"))
    posicao = models.CharField(
        "posição do recorte", max_length=20, default="50% 50%",
        help_text="object-position do CSS, para o recorte não cortar a cabeça (ex.: 50% 20%).",
    )
    principal = models.BooleanField(default=False)
    criado_em = models.DateTimeField(auto_now_add=True)
    # SET_NULL: a foto continua se a conta de quem enviou for removida.
    enviado_por = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        verbose_name = "foto do cão"
        verbose_name_plural = "fotos dos cães"
        ordering = ["-principal", "criado_em"]
        constraints = [
            models.UniqueConstraint(fields=["cao"], condition=Q(principal=True), name="uma_foto_principal_por_cao"),
        ]

    def __str__(self):
        return f"Foto de {self.cao.nome}"


class Vacina(models.Model):
    cao = models.ForeignKey(Cao, on_delete=models.CASCADE, related_name="vacinas")
    nome = models.CharField(max_length=60)
    dose = models.CharField(max_length=60)
    aplicada_em = models.DateField(null=True, blank=True)
    prevista = models.DateField("próxima dose", null=True, blank=True)
    veterinario = models.CharField("veterinário", max_length=120, blank=True)

    class Meta:
        verbose_name = "vacina"
        ordering = ["aplicada_em", "prevista", "id"]

    def __str__(self):
        return f"{self.nome} ({self.dose})"


class EventoHistorico(models.Model):
    """Linha do tempo pública do cão. A maioria dos eventos é criada automaticamente (caes/servicos.py)."""

    class Tipo(models.TextChoices):
        RESGATE = "resgate", "Resgate"
        ENTRADA = "entrada", "Entrada"
        VACINA = "vacina", "Vacina"
        VERMIFUGO = "vermifugo", "Vermífugo"
        CASTRACAO = "castracao", "Castração"
        TRATAMENTO = "tratamento", "Tratamento"
        SITUACAO = "situacao", "Mudança de situação"
        ADOCAO = "adocao", "Adoção"
        DEVOLUCAO = "devolucao", "Devolução"
        ACOMPANHAMENTO = "acompanhamento", "Acompanhamento"

    cao = models.ForeignKey(Cao, on_delete=models.CASCADE, related_name="historico")
    data = models.DateTimeField()
    tipo = models.CharField(max_length=20, choices=Tipo.choices)
    descricao = models.CharField("descrição", max_length=300)
    responsavel = models.CharField("responsável", max_length=120, blank=True)
    automatico = models.BooleanField(default=False)
    criado_por = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.SET_NULL, null=True, blank=True)

    class Meta:
        verbose_name = "evento do histórico"
        verbose_name_plural = "eventos do histórico"
        ordering = ["data", "id"]

    def __str__(self):
        return f"{self.cao.nome}: {self.descricao}"
