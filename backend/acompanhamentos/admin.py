from django.contrib import admin

from .models import MarcoAcompanhamento, MidiaAcompanhamento


class MidiaInline(admin.TabularInline):
    model = MidiaAcompanhamento
    extra = 0
    fields = ["tipo", "tamanho_bytes", "enviado_em"]
    readonly_fields = fields


@admin.register(MarcoAcompanhamento)
class MarcoAdmin(admin.ModelAdmin):
    list_display = ["adocao", "tipo", "previsto_para", "situacao_display", "entregue_em"]
    list_filter = ["tipo"]
    search_fields = ["adocao__protocolo", "adocao__cao__nome"]
    raw_id_fields = ["adocao"]
    inlines = [MidiaInline]

    @admin.display(description="situação")
    def situacao_display(self, obj):
        return MarcoAcompanhamento.Situacao(obj.situacao).label
