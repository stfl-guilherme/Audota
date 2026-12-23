from django.db import models


class MunicipioQuerySet(models.QuerySet):
    def ativos(self):
        return self.filter(ativo=True)


class Municipio(models.Model):
    """
    Os 9 municípios da Quarta Colônia ficam cadastrados desde já, mas só os ATIVOS aparecem
    na interface e são aceitos em cadastros. No piloto, só São João do Polêsine está ativo.
    Ativar outro município depois é só marcar o campo no Admin, sem migração.
    """

    nome = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True)
    uf = models.CharField(max_length=2, default="RS")
    ativo = models.BooleanField(default=False)

    objects = MunicipioQuerySet.as_manager()

    class Meta:
        verbose_name = "município"
        ordering = ["nome"]

    def __str__(self):
        return self.nome
