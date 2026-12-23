from datetime import timedelta
from io import StringIO

from django.core import mail
from django.core.management import call_command
from django.test import TestCase, override_settings
from django.utils import timezone
from rest_framework.test import APIClient

from adocoes import servicos as adocao
from adocoes.models import PedidoAdocao
from contas.documentos import VERSOES
from core import fabricas as fab

from .models import MarcoAcompanhamento


class Base(TestCase):
    def setUp(self):
        self.ong = fab.ong()
        self.membro = fab.usuario("instituicao", instituicao=self.ong)
        self.cid = fab.usuario("cidadao")
        self.cao = fab.cao(self.ong, self.membro)
        self.pedido = self.adotar(self.cid, self.cao)
        self.c = APIClient()

    def adotar(self, cidadao, cao, dias_atras=0):
        """Cria uma adoção concluída `dias_atras` dias atrás (os marcos saem dessa data)."""
        p = adocao.criar_pedido(adotante=cidadao, cao=cao, ip="127.0.0.1", versao_termo=VERSOES["termo_adocao"],
                                versao_privacidade=VERSOES["politica_privacidade"],
                                dados=dict(municipio=fab.municipio(), moradia="casa", imovel="proprio",
                                           tem_quintal=True, outros_animais="", motivo="Quero muito adotar."))
        adocao.aprovar(p, self.membro)
        with self.captureOnCommitCallbacks(execute=False):
            adocao.concluir(p, versao_termo=VERSOES["termo_adocao"], ip="127.0.0.1")
        if dias_atras:
            # Simula uma adoção antiga recriando as datas dos marcos.
            PedidoAdocao.objects.filter(pk=p.pk).update(concluido_em=timezone.now() - timedelta(days=dias_atras))
            p.refresh_from_db()
            MarcoAcompanhamento.objects.filter(adocao=p).delete()
            from .servicos import criar_marcos
            criar_marcos(p)
        return p

    def como(self, u):
        self.c.force_login(u)
        return self.c

    def marco(self, tipo="mes_1", pedido=None):
        return MarcoAcompanhamento.objects.get(adocao=pedido or self.pedido, tipo=tipo)


class SituacaoTests(Base):
    def test_marcos_criados_na_conclusao(self):
        self.assertEqual(MarcoAcompanhamento.objects.filter(adocao=self.pedido).count(), 3)
        self.assertEqual(self.marco().situacao, "aguardando")

    def test_atrasado_depois_da_tolerancia(self):
        antigo = self.adotar(fab.usuario("cidadao"), fab.cao(self.ong, nome="Velho"), dias_atras=45)
        self.assertEqual(self.marco(pedido=antigo).situacao, "atrasado")
        self.assertEqual(self.marco("mes_6", pedido=antigo).situacao, "aguardando")


class PermissaoTests(Base):
    def test_cidadao_ve_so_os_seus(self):
        outro = fab.usuario("cidadao")
        self.adotar(outro, fab.cao(self.ong, nome="Outro"))
        r = self.como(self.cid).get("/api/acompanhamentos/").json()
        self.assertEqual({m["adocao"]["id"] for m in r}, {self.pedido.id})

    def test_ong_ve_os_da_ong_e_outra_ong_nao(self):
        self.assertEqual(len(self.como(self.membro).get("/api/acompanhamentos/").json()), 3)
        intruso = fab.usuario("instituicao", instituicao=fab.ong("Outra"))
        self.assertEqual(self.como(intruso).get("/api/acompanhamentos/").json(), [])

    def test_visitante_e_fiscal_barrados(self):
        self.assertEqual(self.c.get("/api/acompanhamentos/").status_code, 403)
        self.assertEqual(self.como(fab.usuario("fiscal")).get("/api/acompanhamentos/").status_code, 403)


class EntregaTests(Base):
    def setUp(self):
        super().setUp()
        self.antigo = self.adotar(self.cid, fab.cao(self.ong, nome="Bisteca"), dias_atras=30)
        self.m = self.marco(pedido=self.antigo)  # mes_1, pendente/atrasado

    def entregar(self, usuario, marco, arquivos):
        return self.como(usuario).post(f"/api/acompanhamentos/{marco.pk}/entregar/",
                                       {"relato": "Está ótimo!", "arquivos": arquivos}, format="multipart")

    def test_entrega_com_foto_e_video_e_download_restrito(self):
        r = self.entregar(self.cid, self.m, [fab.imagem(), fab.video()])
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["situacao"], "entregue")
        self.assertEqual(sorted(x["tipo"] for x in r.json()["midias"]), ["imagem", "video"])
        url = r.json()["midias"][0]["url"]
        self.assertEqual(self.como(self.membro).get(url).status_code, 200)
        self.assertEqual(self.como(fab.usuario("cidadao")).get(url).status_code, 404)
        self.c.logout()
        self.assertEqual(self.c.get(url).status_code, 403)
        self.assertTrue(self.antigo.cao.historico.filter(tipo="acompanhamento").exists())
        # Não dá para enviar duas vezes.
        self.assertEqual(self.entregar(self.cid, self.m, [fab.imagem()]).status_code, 400)

    def test_regras_de_envio(self):
        self.assertEqual(self.entregar(self.cid, self.m, []).status_code, 400)
        self.assertEqual(self.entregar(self.cid, self.marco(), [fab.imagem()]).status_code, 400)  # ainda aguardando
        self.assertEqual(self.entregar(self.membro, self.m, [fab.imagem()]).status_code, 403)
        self.assertEqual(self.entregar(fab.usuario("cidadao"), self.m, [fab.imagem()]).status_code, 404)

    @override_settings(AUDOTA_UPLOAD_MAX_IMAGEM_MB=0)
    def test_limite_de_tamanho(self):
        r = self.entregar(self.cid, self.m, [fab.imagem()])
        self.assertEqual(r.status_code, 400)
        self.assertIn("arquivos", r.json())

    def test_formato_falso_recusado(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        falso = SimpleUploadedFile("foto.jpg", b"isto nao e imagem", content_type="image/jpeg")
        self.assertEqual(self.entregar(self.cid, self.m, [falso]).status_code, 400)

    def test_filtro_por_situacao(self):
        r = self.como(self.membro).get("/api/acompanhamentos/?situacao=pendente").json()
        self.assertEqual([m["id"] for m in r], [self.m.id])


class LembretesTests(Base):
    def test_comando_envia_uma_vez_so(self):
        antigo = self.adotar(fab.usuario("cidadao"), fab.cao(self.ong, nome="Velho"), dias_atras=45)
        pendente = self.adotar(fab.usuario("cidadao"), fab.cao(self.ong, nome="Novo"), dias_atras=27)
        mail.outbox = []
        out = StringIO()
        with self.captureOnCommitCallbacks(execute=True):
            call_command("enviar_lembretes_acompanhamento", stdout=out)
        self.assertIn("Lembretes: 1", out.getvalue())
        self.assertIn("avisos de atraso: 1", out.getvalue())
        destinos = [m.to[0] for m in mail.outbox]
        self.assertIn(antigo.adotante.email, destinos)
        self.assertIn(pendente.adotante.email, destinos)
        self.assertIn(self.ong.email, destinos)  # resumo de atrasados para a ONG
        mail.outbox = []
        with self.captureOnCommitCallbacks(execute=True):
            call_command("enviar_lembretes_acompanhamento", stdout=StringIO())
        self.assertEqual(mail.outbox, [])
