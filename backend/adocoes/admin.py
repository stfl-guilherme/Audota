from django.contrib import admin

from .models import PedidoAdocao


@admin.register(PedidoAdocao)
class PedidoAdocaoAdmin(admin.ModelAdmin):
    list_display = ["protocolo", "cao", "adotante", "status", "criado_em", "concluido_em"]
    list_filter = ["status"]
    search_fields = ["protocolo", "cao__nome", "adotante__email"]
    readonly_fields = ["protocolo", "criado_em", "decidido_em", "concluido_em", "data_entrega", "concluido_por",
                       "retornou_da_espera_em"]
    raw_id_fields = ["cao", "adotante", "decidido_por"]
