from django.contrib import admin

from .models import Cao, EventoHistorico, FotoCao, Vacina


class FotoInline(admin.TabularInline):
    model = FotoCao
    extra = 0
    fields = ["arquivo", "posicao", "principal"]


class VacinaInline(admin.TabularInline):
    model = Vacina
    extra = 0


class EventoInline(admin.TabularInline):
    model = EventoHistorico
    extra = 0
    fields = ["data", "tipo", "descricao", "responsavel", "automatico"]


@admin.register(Cao)
class CaoAdmin(admin.ModelAdmin):
    list_display = ["codigo", "nome", "instituicao", "municipio", "situacao", "castrado", "cadastrado_em"]
    list_filter = ["situacao", "porte", "castrado", "instituicao", "municipio"]
    search_fields = ["codigo", "nome", "raca_provavel"]
    readonly_fields = ["codigo", "cadastrado_em"]
    inlines = [FotoInline, VacinaInline, EventoInline]
