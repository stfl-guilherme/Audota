"""Limpeza de metadados de fotos e vídeos (core/midia.py) e os três pontos de upload que a usam."""
import io
import os
import re
import shutil
import tempfile
import unittest
from datetime import timedelta
from io import StringIO
from unittest import mock

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.files.uploadedfile import SimpleUploadedFile
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from PIL import Image, PngImagePlugin
from rest_framework.test import APIClient

from adocoes import servicos as adocao
from caes.models import FotoCao
from contas.documentos import VERSOES
from core import fabricas as fab
from core import midia
from core.arquivos import validar_imagem
from denuncias.models import FotoDenuncia

TEM_FFMPEG = bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))
GPS = 0x8825
ORIENTACAO = 0x0112
UUID_HEX = re.compile(r"/[0-9a-f]{32}\.\w+$")


def jpeg_com_gps(tamanho=(40, 20), orientacao=None, nome="IMG_casa_da_maria.jpg"):
    img = Image.new("RGB", tamanho, (200, 30, 30))
    # Metade direita azul: permite conferir para que lado a foto foi girada.
    img.paste((30, 30, 200), (tamanho[0] // 2, 0, tamanho[0], tamanho[1]))
    exif = Image.Exif()
    exif[0x010F] = "Fabricante do celular"
    exif[GPS] = {1: "S", 2: (29.0, 41.0, 0.0), 3: "W", 4: (53.0, 27.0, 0.0)}
    if orientacao:
        exif[ORIENTACAO] = orientacao
    buf = io.BytesIO()
    img.save(buf, "JPEG", exif=exif, comment=b"rua tal, 123")
    return SimpleUploadedFile(nome, buf.getvalue(), content_type="image/jpeg")


def png_com_metadados():
    info = PngImagePlugin.PngInfo()
    info.add_text("Location", "-29.68,-53.45")
    info.add_itxt("XML:com.adobe.xmp", "<x:xmpmeta>GPS</x:xmpmeta>")
    exif = Image.Exif()
    exif[GPS] = {1: "S", 2: (29.0, 41.0, 0.0)}
    buf = io.BytesIO()
    Image.new("RGBA", (16, 16), (10, 200, 10, 128)).save(buf, "PNG", pnginfo=info, exif=exif)
    return SimpleUploadedFile("foto.png", buf.getvalue(), content_type="image/png")


def abrir(conteudo):
    conteudo.seek(0)
    return Image.open(io.BytesIO(conteudo.read()))


class ImagemTests(TestCase):
    def test_jpeg_com_gps_sai_sem_gps_nem_exif(self):
        original = jpeg_com_gps()
        self.assertIn("gps", midia.metadados_da_imagem(original))
        limpo = midia.limpar(original, "imagem")
        self.assertEqual(midia.metadados_da_imagem(limpo), [])
        img = abrir(limpo)
        self.assertEqual(img.format, "JPEG")
        self.assertEqual(len(img.getexif()), 0)
        self.assertNotIn("comment", img.info)
        self.assertNotIn(b"Exif", limpo.read()[:200])

    def test_orientacao_rotacionada_sai_na_posicao_certa(self):
        # Orientation=6: a câmera gravou deitado e pede giro de 90° no sentido horário.
        limpo = abrir(midia.limpar(jpeg_com_gps(tamanho=(40, 20), orientacao=6), "imagem"))
        self.assertEqual(limpo.size, (20, 40))
        self.assertNotIn(ORIENTACAO, limpo.getexif())
        # Depois do giro horário, a metade azul (que era a direita) fica embaixo.
        r, g, b = limpo.convert("RGB").getpixel((10, 35))
        self.assertGreater(b, r)

    def test_png_com_metadados_sai_limpo_e_mantem_transparencia(self):
        original = png_com_metadados()
        self.assertTrue(midia.metadados_da_imagem(original))
        limpo = midia.limpar(original, "imagem")
        img = abrir(limpo)
        self.assertEqual(img.format, "PNG")
        self.assertEqual(midia.metadados_da_imagem(limpo), [])
        self.assertEqual(img.text, {})
        self.assertEqual(img.mode, "RGBA")

    def test_webp_sem_metadados(self):
        buf = io.BytesIO()
        exif = Image.Exif()
        exif[GPS] = {1: "S", 2: (29.0, 41.0, 0.0)}
        Image.new("RGB", (16, 16), (1, 2, 3)).save(buf, "WEBP", exif=exif, xmp=b"<x>GPS</x>")
        limpo = midia.limpar(SimpleUploadedFile("f.webp", buf.getvalue()), "imagem")
        self.assertEqual(abrir(limpo).format, "WEBP")
        self.assertEqual(midia.metadados_da_imagem(limpo), [])

    def test_perfil_icc_e_mantido(self):
        icc = b"\x00" * 128  # o Pillow grava o perfil como veio; serve para conferir que não some
        buf = io.BytesIO()
        Image.new("RGB", (8, 8)).save(buf, "JPEG", icc_profile=icc)
        limpo = abrir(midia.limpar(SimpleUploadedFile("f.jpg", buf.getvalue()), "imagem"))
        self.assertEqual(limpo.info.get("icc_profile"), icc)

    def test_heic_rejeitado_com_mensagem_clara(self):
        with self.assertRaisesMessage(ValidationError, "HEIC"):
            validar_imagem(SimpleUploadedFile("IMG_0001.HEIC", b"\x00\x00\x00\x18ftypheic" + b"\x00" * 50))


@unittest.skipUnless(TEM_FFMPEG, "ffmpeg/ffprobe não instalados")
class VideoTests(TestCase):
    LOCAL = {"location": "+29.6833-053.4500/", "com.apple.quicktime.location.ISO6709": "+29.6833-053.4500+010.000/"}

    def tags(self, conteudo):
        with tempfile.NamedTemporaryFile(suffix=os.path.splitext(conteudo.name)[1]) as tmp:
            conteudo.seek(0)
            tmp.write(conteudo.read())
            tmp.flush()
            return midia.tags_do_video(tmp.name)

    def test_video_com_localizacao_sai_sem_a_tag(self):
        for nome in ("video.mov", "video.mp4"):
            with self.subTest(nome):
                original = fab.video_real(nome, self.LOCAL)
                self.assertTrue(midia.tem_localizacao(self.tags(original)))
                limpo = midia.limpar(original, "video")
                self.assertIsNot(limpo, original)
                tags = self.tags(limpo)
                self.assertFalse(midia.tem_localizacao(tags), tags)
                self.assertEqual(midia.tags_sensiveis(tags), {})

    def test_webm(self):
        limpo = midia.limpar(fab.video_real("video.webm", {"location": "+1+2/"}), "video")
        self.assertFalse(midia.tem_localizacao(self.tags(limpo)))

    def test_localizacao_que_sobra_e_rejeitada(self):
        with mock.patch.object(midia, "tags_do_video", return_value={"location": "+1+2/"}):
            with self.assertRaisesMessage(ValidationError, "localização"):
                midia.limpar(fab.video_real("video.mp4"), "video")


class VideoSemFfmpegTests(TestCase):
    def video(self):
        return SimpleUploadedFile("v.mp4", b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 100)

    @override_settings(EXIGIR_LIMPEZA_VIDEO=True)
    def test_exigindo_limpeza_sem_ffmpeg_rejeita(self):
        with mock.patch("core.midia.shutil.which", return_value=None):
            with self.assertRaisesMessage(ValidationError, "Não conseguimos preparar o vídeo"):
                midia.limpar(self.video(), "video")

    @override_settings(EXIGIR_LIMPEZA_VIDEO=False)
    def test_sem_exigir_aceita_com_aviso_no_log(self):
        original = self.video()
        with mock.patch("core.midia.shutil.which", return_value=None), self.assertLogs("audota.midia", "WARNING"):
            self.assertIs(midia.limpar(original, "video"), original)

    @override_settings(EXIGIR_LIMPEZA_VIDEO=True)
    @unittest.skipUnless(TEM_FFMPEG, "ffmpeg/ffprobe não instalados")
    def test_exigindo_limpeza_e_ffmpeg_falha_rejeita(self):
        with self.assertRaises(ValidationError):
            midia.limpar(self.video(), "video")  # cabeçalho falso: o ffmpeg não consegue ler


class PontosDeEntradaTests(TestCase):
    """Os três uploads passam pela limpeza e salvam com nome aleatório."""

    def setUp(self):
        self.mun = fab.municipio()
        self.ong = fab.ong(mun=self.mun)
        self.membro = fab.usuario("instituicao", instituicao=self.ong)
        self.cid = fab.usuario("cidadao")
        self.c = APIClient()

    def espiar(self):
        return mock.patch("core.midia.limpar", wraps=midia.limpar)

    def conferir_arquivo(self, campo):
        self.assertRegex(campo.name, UUID_HEX)  # nome aleatório, não "IMG_casa_da_maria.jpg"
        self.assertNotIn("maria", campo.name)
        with campo.storage.open(campo.name, "rb") as fh:
            self.assertEqual(midia.metadados_da_imagem(ContentFile(fh.read())), [])

    def test_foto_de_cao(self):
        cao = fab.cao(self.ong, self.membro)
        self.c.force_login(self.membro)
        with self.espiar() as espiao:
            r = self.c.post(f"/api/instituicao/caes/{cao.pk}/fotos/", {"arquivo": jpeg_com_gps()}, format="multipart")
        self.assertEqual(r.status_code, 201, r.content)
        espiao.assert_called_once()
        self.conferir_arquivo(FotoCao.objects.get().arquivo)

    def test_foto_de_denuncia(self):
        self.c.force_login(self.cid)
        dados = {"tipo": "abandono", "municipio": self.mun.nome, "endereco": "Rua A, 1", "descricao": "Cão sozinho há dias.",
                 "latitude": "-29.6", "longitude": "-53.4", "fotos": [jpeg_com_gps(), png_com_metadados()]}
        with self.espiar() as espiao:
            r = self.c.post("/api/denuncias/", dados, format="multipart")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(espiao.call_count, 2)
        for f in FotoDenuncia.objects.all():
            self.conferir_arquivo(f.arquivo)

    def test_midia_do_acompanhamento(self):
        cao = fab.cao(self.ong, self.membro)
        p = adocao.criar_pedido(adotante=self.cid, cao=cao, versao_termo=VERSOES["termo_adocao"],
                                versao_privacidade=VERSOES["politica_privacidade"],
                                dados=dict(municipio=self.mun, moradia="casa", imovel="proprio", tem_quintal=True,
                                           outros_animais="", motivo="Quero muito adotar."))
        adocao.aprovar(p, self.membro)
        type(p).objects.filter(pk=p.pk).update(decidido_em=timezone.now() - timedelta(days=40))
        adocao.concluir(p, self.membro, data_entrega=timezone.localdate() - timedelta(days=30))
        marco = p.marcos.get(tipo="mes_1")
        self.c.force_login(self.cid)
        with self.espiar() as espiao:
            r = self.c.post(f"/api/acompanhamentos/{marco.pk}/entregar/",
                            {"relato": "Tudo bem!", "arquivos": [jpeg_com_gps(), fab.video()]}, format="multipart")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual([c.args[1] for c in espiao.call_args_list], ["imagem", "video"])
        foto = marco.midias.get(tipo="imagem")
        self.conferir_arquivo(foto.arquivo)
        self.assertEqual(foto.tamanho_bytes, foto.arquivo.size)


class ComandoLimparMetadadosTests(TestCase):
    def test_dry_run_nao_altera_e_execucao_limpa(self):
        ong = fab.ong()
        membro = fab.usuario("instituicao", instituicao=ong)
        cao = fab.cao(ong, membro)
        # Foto antiga, salva antes da limpeza automática (direto no model, sem passar pela view).
        foto = FotoCao.objects.create(cao=cao, arquivo=jpeg_com_gps(), principal=True)
        nome_antigo = foto.arquivo.name

        saida = StringIO()
        call_command("limpar_metadados_midia", "--dry-run", stdout=saida)
        self.assertIn("seriam limpos: 1", saida.getvalue())
        foto.refresh_from_db()
        self.assertEqual(foto.arquivo.name, nome_antigo)

        saida = StringIO()
        call_command("limpar_metadados_midia", stdout=saida)
        self.assertIn("limpos: 1", saida.getvalue())
        foto.refresh_from_db()
        self.assertNotEqual(foto.arquivo.name, nome_antigo)
        self.assertFalse(foto.arquivo.storage.exists(nome_antigo))
        with foto.arquivo.open("rb") as fh:
            self.assertEqual(midia.metadados_da_imagem(ContentFile(fh.read())), [])

        saida = StringIO()
        call_command("limpar_metadados_midia", stdout=saida)
        self.assertIn("já limpos: 1", saida.getvalue())
