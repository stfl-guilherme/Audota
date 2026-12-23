from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from django.contrib.auth.forms import UserCreationForm
from django.utils import timezone

from core.admin import SomenteLeituraMixin

from .models import Consentimento, Usuario


class UsuarioCriacaoForm(UserCreationForm):
    class Meta:
        model = Usuario
        fields = ["email", "nome", "telefone", "papel", "instituicao", "municipio"]


@admin.register(Usuario)
class UsuarioAdmin(UserAdmin):
    """
    A equipe usa este cadastro para criar contas de ONG e de fiscal.

    O CPF NUNCA aparece completo aqui (docs/01-decisoes.md T13): o campo é excluído do formulário
    e só a versão mascarada é exibida.
    """

    add_form = UsuarioCriacaoForm
    ordering = ["nome"]
    list_display = ["nome", "email", "papel", "instituicao", "municipio", "cpf_mascarado", "nivel_verificacao", "is_active"]
    list_filter = ["papel", "nivel_verificacao", "is_active", "instituicao", "municipio"]
    search_fields = ["nome", "email"]
    readonly_fields = ["cpf_mascarado", "last_login", "date_joined", "email_confirmado_em"]
    fieldsets = [
        (None, {"fields": ["email", "password"]}),
        ("Dados pessoais", {"fields": ["nome", "telefone", "cpf_mascarado"]}),
        ("Papel no Audota", {"fields": ["papel", "instituicao", "municipio"]}),
        ("Verificação", {"fields": ["email_confirmado_em", "nivel_verificacao", "provedor_identidade"]}),
        ("Permissões do Admin", {"fields": ["is_active", "is_staff", "is_superuser", "groups"], "classes": ["collapse"]}),
        ("Datas", {"fields": ["last_login", "date_joined"]}),
    ]
    add_fieldsets = [
        (None, {"classes": ["wide"], "fields": ["email", "nome", "telefone", "papel", "instituicao", "municipio",
                                                "password1", "password2"]}),
    ]

    @admin.display(description="CPF")
    def cpf_mascarado(self, obj):
        return obj.cpf_mascarado or "—"

    def save_model(self, request, obj, form, change):
        # Contas de ONG e fiscal são criadas pela equipe, que já conferiu a pessoa:
        # o e-mail é dado como confirmado para o login funcionar de imediato.
        if obj.papel in (Usuario.Papel.INSTITUICAO, Usuario.Papel.FISCAL, Usuario.Papel.EQUIPE) and not obj.email_confirmado_em:
            obj.email_confirmado_em = timezone.now()
        super().save_model(request, obj, form, change)


@admin.register(Consentimento)
class ConsentimentoAdmin(SomenteLeituraMixin, admin.ModelAdmin):
    list_display = ["usuario", "documento", "versao", "contexto", "pedido", "aceito_em", "ip"]
    list_filter = ["documento", "versao", "contexto"]
    search_fields = ["usuario__email"]
