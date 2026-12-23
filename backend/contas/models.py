from django.contrib.auth.models import AbstractUser, BaseUserManager
from django.db import models
from django.db.models import Q

from .cpf import formatar_cpf, mascarar_cpf


class UsuarioManager(BaseUserManager):
    """Login por e-mail (não existe "username")."""

    use_in_migrations = True

    def _criar(self, email, password, **extra):
        if not email:
            raise ValueError("O e-mail é obrigatório.")
        usuario = self.model(email=self.normalize_email(email).lower(), **extra)
        usuario.set_password(password)
        usuario.save(using=self._db)
        return usuario

    def create_user(self, email, password=None, **extra):
        extra.setdefault("is_staff", False)
        extra.setdefault("is_superuser", False)
        return self._criar(email, password, **extra)

    def create_superuser(self, email, password=None, **extra):
        extra.update(is_staff=True, is_superuser=True, papel=Usuario.Papel.EQUIPE)
        extra.setdefault("nome", "Equipe Audota")
        return self._criar(email, password, **extra)


class Usuario(AbstractUser):
    """
    Uma conta = um papel (docs/01-decisoes.md T06).

    - cidadao: cadastro próprio pelo site. Uma conta serve para adotar E denunciar.
    - instituicao: membro de uma ONG; criado pela equipe no Admin.
    - fiscal: servidor da prefeitura; criado pela equipe no Admin, com município.
    - equipe: administração do Audota (Django Admin).
    """

    class Papel(models.TextChoices):
        CIDADAO = "cidadao", "Cidadão"
        INSTITUICAO = "instituicao", "Instituição"
        FISCAL = "fiscal", "Fiscal"
        EQUIPE = "equipe", "Equipe Audota"

    class NivelVerificacao(models.TextChoices):
        NENHUM = "nenhum", "Nenhum"
        # Piloto: e-mail confirmado + CPF com dígitos válidos + telefone.
        FRACO = "fraco", "Fraco (e-mail + CPF + telefone)"
        # Reservado para o login gov.br (fora do piloto). Já existe para não exigir migração depois.
        FORTE = "forte", "Forte (gov.br)"

    class Provedor(models.TextChoices):
        LOCAL = "local", "Cadastro no Audota"
        GOVBR = "govbr", "gov.br (futuro)"

    username = None
    first_name = None
    last_name = None
    email = models.EmailField("e-mail", unique=True)
    nome = models.CharField(max_length=150)
    telefone = models.CharField(max_length=20, blank=True, help_text="Só dígitos, com DDD.")
    # Só dígitos. Nulo para ONG/fiscal/equipe. unique=True aceita vários nulos (Postgres e SQLite).
    cpf = models.CharField("CPF", max_length=11, unique=True, null=True, blank=True)
    papel = models.CharField(max_length=20, choices=Papel.choices, default=Papel.CIDADAO)
    # PROTECT: não se apaga uma ONG que ainda tem membros nem um município com fiscal.
    instituicao = models.ForeignKey(
        "instituicoes.Instituicao", on_delete=models.PROTECT, null=True, blank=True, related_name="membros",
        verbose_name="instituição",
    )
    municipio = models.ForeignKey(
        "municipios.Municipio", on_delete=models.PROTECT, null=True, blank=True, related_name="fiscais",
        verbose_name="município (jurisdição do fiscal)",
    )
    email_confirmado_em = models.DateTimeField("e-mail confirmado em", null=True, blank=True)
    nivel_verificacao = models.CharField(
        "nível de verificação", max_length=10, choices=NivelVerificacao.choices, default=NivelVerificacao.NENHUM
    )
    provedor_identidade = models.CharField(
        "provedor de identidade", max_length=10, choices=Provedor.choices, default=Provedor.LOCAL
    )

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = ["nome"]

    objects = UsuarioManager()

    class Meta:
        verbose_name = "usuário"
        ordering = ["nome"]
        constraints = [
            # Garantias no BANCO (não só no formulário) de que cada papel tem o vínculo que precisa.
            models.CheckConstraint(
                condition=~Q(papel="instituicao") | Q(instituicao__isnull=False),
                name="usuario_instituicao_tem_ong",
            ),
            models.CheckConstraint(
                condition=~Q(papel="fiscal") | Q(municipio__isnull=False),
                name="usuario_fiscal_tem_municipio",
            ),
            models.CheckConstraint(
                condition=~Q(papel="cidadao") | Q(cpf__isnull=False),
                name="usuario_cidadao_tem_cpf",
            ),
        ]

    def __str__(self):
        return f"{self.nome} <{self.email}>"

    @property
    def cpf_mascarado(self) -> str:
        return mascarar_cpf(self.cpf)

    @property
    def cpf_formatado(self) -> str:
        """CPF COMPLETO. Usar só onde a regra permite (tela da denúncia, para o fiscal)."""
        return formatar_cpf(self.cpf)

    @property
    def verificado(self) -> bool:
        return self.nivel_verificacao in (self.NivelVerificacao.FRACO, self.NivelVerificacao.FORTE)


class Consentimento(models.Model):
    """
    Prova de que a pessoa aceitou UMA VERSÃO de um documento (LGPD art. 8º).
    Nunca é editado nem apagado: se o texto mudar, nasce uma versão nova e um aceite novo.
    """

    class Documento(models.TextChoices):
        TERMOS_USO = "termos_uso", "Termos de Uso"
        POLITICA_PRIVACIDADE = "politica_privacidade", "Política de Privacidade"
        TERMO_ADOCAO = "termo_adocao", "Termo de Adoção Responsável"

    class Contexto(models.TextChoices):
        CADASTRO = "cadastro", "Cadastro"
        PEDIDO = "pedido", "Pedido de adoção"
        # Usado até a conclusão passar para a ONG (D17); fica para os registros antigos.
        CONCLUSAO = "conclusao", "Conclusão da adoção"
        # Adotante aceitou a versão nova do Termo de Adoção depois do pedido.
        REACEITE = "reaceite", "Novo aceite (termo atualizado)"

    # PROTECT: a prova do consentimento não pode sumir junto com a conta (exclusão = anonimização).
    usuario = models.ForeignKey(Usuario, on_delete=models.PROTECT, related_name="consentimentos")
    documento = models.CharField(max_length=30, choices=Documento.choices)
    versao = models.CharField("versão", max_length=20)
    contexto = models.CharField(max_length=20, choices=Contexto.choices)
    pedido = models.ForeignKey(
        "adocoes.PedidoAdocao", on_delete=models.PROTECT, null=True, blank=True, related_name="consentimentos"
    )
    ip = models.GenericIPAddressField("IP", null=True, blank=True)
    aceito_em = models.DateTimeField(auto_now_add=True)

    class Meta:
        verbose_name = "consentimento"
        ordering = ["-aceito_em"]

    def __str__(self):
        return f"{self.get_documento_display()} v{self.versao} — {self.usuario_id}"
