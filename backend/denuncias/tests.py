from django.core import mail
from django.test import TestCase
from rest_framework.test import APIClient

from core import fabricas as fab

from .models import AcessoDadosDenunciante, Denuncia


def payload(**extra):
    d = {"tipo": "acorrentado", "municipio": "São João do Polêsine", "endereco": "Rua das Flores, 10",
         "referencia": "Perto da praça", "latitude": "-29.660000", "longitude": "-53.450000",
         "descricao": "Cão acorrentado sem água há vários dias, latindo muito."}
    d.update(extra)
    return d


class Base(TestCase):
    def setUp(self):
        self.mun = fab.municipio()
        self.cid = fab.usuario("cidadao")
        self.fiscal = fab.usuario("fiscal", municipio=self.mun)
        self.ong = fab.ong(mun=self.mun)
        self.membro = fab.usuario("instituicao", instituicao=self.ong)
        self.c = APIClient()

    def como(self, u):
        self.c.force_login(u)
        return self.c

    def denunciar(self, usuario=None, fotos=None, **extra):
        dados = payload(**extra)
        dados["fotos"] = [fab.imagem()] if fotos is None else fotos
        return self.como(usuario or self.cid).post("/api/denuncias/", dados, format="multipart")


class CriacaoTests(Base):
    def test_cria_com_protocolo_e_avisa_fiscal_sem_identidade(self):
        with self.captureOnCommitCallbacks(execute=True):
            r = self.denunciar()
        self.assertEqual(r.status_code, 201, r.content)
        self.assertRegex(r.json()["protocolo"], r"^DEN-\d{4}-\d{4}$")
        self.assertNotIn("denunciante", r.json())
        self.assertEqual(mail.outbox[0].to, [self.fiscal.email])
        self.assertNotIn(self.cid.nome, mail.outbox[0].body)
        self.assertNotIn(self.cid.email, mail.outbox[0].body)

    def test_exige_login_verificacao_foto_e_localizacao(self):
        self.c.logout()
        self.assertEqual(self.c.post("/api/denuncias/", payload(), format="multipart").status_code, 403)
        self.assertEqual(self.denunciar(usuario=fab.usuario("cidadao", nivel_verificacao="nenhum")).status_code, 403)
        self.assertEqual(self.denunciar(fotos=[]).status_code, 400)
        sem_local = payload()
        del sem_local["latitude"]
        sem_local["fotos"] = [fab.imagem()]
        self.assertEqual(self.como(self.cid).post("/api/denuncias/", sem_local, format="multipart").status_code, 400)
        self.assertEqual(self.denunciar(latitude="200").status_code, 400)

    def test_ong_e_fiscal_nao_denunciam(self):
        self.assertEqual(self.denunciar(usuario=self.membro).status_code, 403)
        self.assertEqual(self.denunciar(usuario=self.fiscal).status_code, 403)

    def test_municipio_inativo_e_foto_falsa(self):
        fab.municipio("Agudo", ativo=False)
        self.assertEqual(self.denunciar(municipio="Agudo").status_code, 400)
        from django.core.files.uploadedfile import SimpleUploadedFile
        falsa = SimpleUploadedFile("x.png", b"nao e imagem", content_type="image/png")
        self.assertEqual(self.denunciar(fotos=[falsa]).status_code, 400)


class PrivacidadeTests(Base):
    def setUp(self):
        super().setUp()
        self.den = self.denunciar().json()

    def test_ong_nao_ve_denuncia_nem_denunciante(self):
        ong = self.como(self.membro)
        self.assertEqual(ong.get("/api/denuncias/").status_code, 403)
        self.assertEqual(ong.get(f"/api/denuncias/{self.den['id']}/").status_code, 403)
        self.assertEqual(ong.get(self.den["fotos"][0]).status_code, 403)

    def test_visitante_nao_ve(self):
        self.c.logout()
        self.assertEqual(self.c.get("/api/denuncias/").status_code, 403)
        self.assertEqual(self.c.get(self.den["fotos"][0]).status_code, 403)

    def test_outro_cidadao_nao_ve_denuncia_alheia(self):
        outro = self.como(fab.usuario("cidadao"))
        self.assertEqual(outro.get("/api/denuncias/").json(), [])
        self.assertEqual(outro.get(f"/api/denuncias/{self.den['id']}/").status_code, 404)
        self.assertEqual(outro.get(f"/api/denuncias/?protocolo={self.den['protocolo']}").json(), [])
        self.assertEqual(outro.get(self.den["fotos"][0]).status_code, 404)

    def test_denunciante_acompanha_a_propria_sem_log_de_acesso(self):
        r = self.como(self.cid).get(f"/api/denuncias/?protocolo={self.den['protocolo'].lower()}").json()
        self.assertEqual(len(r), 1)
        self.assertNotIn("denunciante", r[0])
        self.assertEqual(self.c.get(self.den["fotos"][0]).status_code, 200)
        self.assertEqual(AcessoDadosDenunciante.objects.count(), 0)

    def test_fiscal_ve_identidade_e_acesso_fica_registrado(self):
        fiscal = self.como(self.fiscal)
        lista = fiscal.get("/api/denuncias/").json()
        self.assertNotIn("denunciante", lista[0])  # a lista não expõe a identidade
        self.assertEqual(AcessoDadosDenunciante.objects.count(), 0)
        r = fiscal.get(f"/api/denuncias/{self.den['id']}/").json()
        self.assertEqual(r["denunciante"]["cpf"], self.cid.cpf_formatado)
        self.assertEqual(r["denunciante"]["email"], self.cid.email)
        acesso = AcessoDadosDenunciante.objects.get()
        self.assertEqual((acesso.usuario, acesso.denuncia_id), (self.fiscal, self.den["id"]))
        self.assertEqual(fiscal.get(self.den["fotos"][0]).status_code, 200)

    def test_fiscal_de_outro_municipio_nao_ve(self):
        outro = fab.usuario("fiscal", municipio=fab.municipio("Faxinal do Soturno"))
        self.assertEqual(self.como(outro).get(f"/api/denuncias/{self.den['id']}/").status_code, 404)
        self.assertEqual(AcessoDadosDenunciante.objects.count(), 0)


class StatusTests(Base):
    def test_fiscal_muda_status_e_denunciante_recebe_email_e_ve_historico(self):
        den = self.denunciar().json()
        with self.captureOnCommitCallbacks(execute=True):
            r = self.como(self.fiscal).post(f"/api/denuncias/{den['id']}/status/",
                                            {"status": "vistoria", "nota": "Equipe foi ao local"}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(mail.outbox[-1].to, [self.cid.email])
        h = self.como(self.cid).get(f"/api/denuncias/{den['id']}/").json()["historico"]
        self.assertEqual([x["status"] for x in h], ["recebida", "vistoria"])
        self.assertNotIn("autor", h[-1])

    def test_cidadao_nao_muda_status(self):
        den = self.denunciar().json()
        r = self.como(self.cid).post(f"/api/denuncias/{den['id']}/status/", {"status": "resolvida", "nota": "ok ok"}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(Denuncia.objects.get().status, "recebida")
