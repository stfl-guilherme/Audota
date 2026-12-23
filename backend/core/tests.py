from datetime import date
from io import StringIO

from django.core.exceptions import ValidationError
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings

from caes.models import Cao
from contas.models import Usuario
from municipios.models import Municipio

from . import fabricas as fab
from .arquivos import classificar_midia, validar_imagem, validar_video
from .protocolos import gerar_protocolo
from .utils import somar_meses


class ProtocoloTests(TestCase):
    def test_sequencia_por_prefixo(self):
        a, b, c = gerar_protocolo("ADO"), gerar_protocolo("ADO"), gerar_protocolo("DEN")
        self.assertTrue(a.endswith("-0001"))
        self.assertTrue(b.endswith("-0002"))
        self.assertTrue(c.startswith("DEN-") and c.endswith("-0001"))


class SomarMesesTests(TestCase):
    def test_fim_de_mes_e_virada_de_ano(self):
        self.assertEqual(somar_meses(date(2026, 1, 31), 1), date(2026, 2, 28))
        self.assertEqual(somar_meses(date(2028, 1, 31), 1), date(2028, 2, 29))  # bissexto
        self.assertEqual(somar_meses(date(2026, 11, 15), 6), date(2027, 5, 15))
        self.assertEqual(somar_meses(date(2026, 12, 22), 12), date(2027, 12, 22))


class ArquivosTests(TestCase):
    def test_imagem_valida(self):
        validar_imagem(fab.imagem())

    def test_extensao_falsa_e_recusada(self):
        falso = SimpleUploadedFile("foto.jpg", b"isto nao e uma imagem", content_type="image/jpeg")
        with self.assertRaises(ValidationError):
            validar_imagem(falso)

    def test_extensao_nao_aceita(self):
        with self.assertRaises(ValidationError):
            validar_imagem(fab.imagem(nome="foto.gif"))

    @override_settings(AUDOTA_UPLOAD_MAX_IMAGEM_MB=0)
    def test_limite_de_tamanho_vem_do_settings(self):
        with self.assertRaisesMessage(ValidationError, "limite de 0 MB"):
            validar_imagem(fab.imagem())

    def test_video(self):
        validar_video(fab.video())
        with self.assertRaises(ValidationError):
            validar_video(SimpleUploadedFile("v.mp4", b"nao sou video" * 10))
        self.assertEqual(classificar_midia(fab.video()), "video")
        self.assertEqual(classificar_midia(fab.imagem()), "imagem")


class ConstraintsTests(TestCase):
    def test_fiscal_sem_municipio_e_recusado_pelo_banco(self):
        from django.db import IntegrityError
        with self.assertRaises(IntegrityError):
            Usuario.objects.create_user(email="f@x.local", password="x", nome="F", papel="fiscal")


class SeedTests(TestCase):
    def test_seed_e_idempotente(self):
        call_command("seed_dev", stdout=StringIO())
        call_command("seed_dev", stdout=StringIO())
        self.assertEqual(Municipio.objects.count(), 9)
        self.assertEqual(list(Municipio.objects.ativos().values_list("nome", flat=True)), ["São João do Polêsine"])
        self.assertEqual(Cao.objects.count(), 12)
        self.assertEqual(Usuario.objects.filter(email="cidadao@audota.local").count(), 1)
        bisteca = Cao.objects.get(nome="Bisteca")
        self.assertEqual(bisteca.situacao, "adotado")
        marco = bisteca.pedidos.get(status="concluido").marcos.get(tipo="mes_1")
        self.assertEqual(marco.situacao, "atrasado")
