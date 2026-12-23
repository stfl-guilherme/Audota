from django.contrib import admin

from .models import SequenciaProtocolo


class SomenteLeituraMixin:
    """Para registros que são PROVA ou AUDITORIA: o Admin mostra, mas ninguém cria, edita ou apaga."""

    def has_add_permission(self, request, obj=None):
        return False

    def has_change_permission(self, request, obj=None):
        return False

    def has_delete_permission(self, request, obj=None):
        return False


@admin.register(SequenciaProtocolo)
class SequenciaProtocoloAdmin(SomenteLeituraMixin, admin.ModelAdmin):
    list_display = ["prefixo", "ano", "ultimo"]


admin.site.site_header = "Audota · Administração"
admin.site.site_title = "Audota"
admin.site.index_title = "Painel da equipe"
