from django.contrib import admin

from core.admin import SomenteLeituraMixin

from .models import AcessoDadosDenunciante, Denuncia, HistoricoDenuncia


class HistoricoInline(admin.TabularInline):
    model = HistoricoDenuncia
    extra = 0
    fields = ["criado_em", "status", "nota"]
    readonly_fields = fields
    can_delete = False


@admin.register(Denuncia)
class DenunciaAdmin(admin.ModelAdmin):
    """
    A identidade do denunciante é visível SÓ para o fiscal (docs/01-decisoes.md D07/T23).
    Por isso o campo `denunciante` é excluído daqui e a busca não aceita dados do denunciante.
    Fotos também ficam de fora (estão no armazenamento privado).
    """

    list_display = ["protocolo", "tipo", "municipio", "status", "criado_em"]
    list_filter = ["status", "tipo", "municipio"]
    search_fields = ["protocolo"]
    exclude = ["denunciante"]
    readonly_fields = ["protocolo", "identidade", "tipo", "municipio", "endereco", "referencia", "latitude",
                       "longitude", "descricao", "criado_em", "atualizado_em"]
    inlines = [HistoricoInline]

    @admin.display(description="denunciante")
    def identidade(self, obj):
        return "Oculto — visível apenas ao fiscal do município, com registro de acesso."

    def has_add_permission(self, request):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(AcessoDadosDenunciante)
class AcessoAdmin(SomenteLeituraMixin, admin.ModelAdmin):
    list_display = ["acessado_em", "usuario", "denuncia", "ip", "contexto"]
    list_filter = ["contexto"]
    search_fields = ["denuncia__protocolo", "usuario__email"]
