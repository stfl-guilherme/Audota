from django.contrib import admin

from .models import Municipio


@admin.register(Municipio)
class MunicipioAdmin(admin.ModelAdmin):
    list_display = ["nome", "uf", "ativo"]
    list_editable = ["ativo"]
    prepopulated_fields = {"slug": ["nome"]}
    search_fields = ["nome"]
