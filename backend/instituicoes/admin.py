from django.contrib import admin

from .models import Instituicao


@admin.register(Instituicao)
class InstituicaoAdmin(admin.ModelAdmin):
    list_display = ["nome", "tipo", "municipio", "email", "ativa"]
    list_filter = ["tipo", "ativa", "municipio"]
    search_fields = ["nome"]
