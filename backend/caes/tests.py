import json
from datetime import date, timedelta

from django.test import TestCase, override_settings
from rest_framework.test import APIClient

from adocoes import servicos as adocao
from contas.documentos import VERSOES
from core import fabricas as fab

from .models import Cao, EventoHistorico

SEGREDOS = ["Rua secreta, 123", "55988887777", "Observação interna sigilosa", "B-99", "Fulano Resgatador"]


def payload(**extra):
    d = {
        "nome": "Bidu", "sexo": "macho", "porte": "pequeno", "nascimento": "2025-06-01", "idade_aproximada": True,
        "peso_kg": 6.5, "raca_provavel": "SRD", "avaliado_por": "cuidador",
        "pelagem": {"cor": "preta", "cor_hex": "#222222", "tipo": "curta", "queda": "pouca"},
        "orelhas": "caidas", "cauda": "longa", "olhos": "castanhos", "sensibilidades": ["Medo de fogos"],
        "situacao": "disponivel", "castrado": False, "castracao": {"data": None, "motivo_pendente": "filhote"},
        "vacinas": [{"nome": "V10", "dose": "1ª dose", "aplicada_em": "2026-12-01", "prevista": "2026-12-22",
                     "veterinario": "Dra. Júlia"}],
        "vermifugo": {"ultima": "2026-12-01", "proxima": "2027-03-01"}, "doencas": [],
        "comportamento": {"temperamento": ["brincalhão"], "criancas": "sim", "caes": "sim", "gatos": "nao_testado",
                          "energia": 3, "moradia": "ambos", "observacoes": ""},
        "interno": {"como_chegou": "resgatado_na_rua", "local_encontrado": "Praça", "resgatado_por": "Voluntária",
                    "contato_resgate": "", "estado_chegada": "saudavel", "baia": "B-02", "observacoes_internas": ""},
    }
    d.update(extra)
    return d


class Base(TestCase):
    def setUp(self):
        self.mun = fab.municipio()
        self.ong = fab.ong(mun=self.mun)
        self.membro = fab.usuario("instituicao", instituicao=self.ong)
        self.cao = fab.cao(self.ong, self.membro)
        self.c = APIClient()


class VitrinePublicaTests(Base):
    def test_visitante_nao_ve_dados_internos_na_lista_nem_na_ficha(self):
        for url in ("/api/caes/", f"/api/caes/{self.cao.codigo}/", "/api/caes/?incluir_indisponiveis=1"):
            r = self.c.get(url)
            self.assertEqual(r.status_code, 200)
            texto = r.content.decode()
            self.assertNotIn("interno", texto)
            for segredo in SEGREDOS:
                self.assertNotIn(segredo, texto, f"{segredo} vazou em {url}")

    def test_membro_da_ong_logado_tambem_recebe_versao_publica_na_vitrine(self):
        self.c.force_login(self.membro)
        self.assertNotIn("interno", self.c.get(f"/api/caes/{self.cao.codigo}/").json())

    def test_busca_nao_procura_em_campos_internos(self):
        self.assertEqual(self.c.get("/api/caes/?busca=Resgatador").json(), [])
        self.assertEqual(len(self.c.get("/api/caes/?busca=rex").json()), 1)

    def test_filtros_e_situacao(self):
        fab.cao(self.ong, nome="Velhinho", nascimento=date.today() - timedelta(days=9 * 365), porte="grande")
        fab.cao(self.ong, nome="Doente", situacao="tratamento")
        nomes = lambda url: sorted(c["nome"] for c in self.c.get(url).json())  # noqa: E731
        self.assertEqual(nomes("/api/caes/"), ["Rex", "Velhinho"])
        self.assertEqual(nomes("/api/caes/?idade=idoso"), ["Velhinho"])
        self.assertEqual(nomes("/api/caes/?porte=medio"), ["Rex"])
        self.assertEqual(nomes("/api/caes/?incluir_indisponiveis=1"), ["Doente", "Rex", "Velhinho"])

    def test_cao_de_municipio_inativo_nao_aparece(self):
        inativo = fab.municipio("Agudo", ativo=False)
        fab.cao(self.ong, nome="Escondido", municipio=inativo)
        self.assertNotIn("Escondido", [c["nome"] for c in self.c.get("/api/caes/").json()])

    def test_codigo_inexistente(self):
        self.assertEqual(self.c.get("/api/caes/CAO-0000-9999/").status_code, 404)


class CrudInstituicaoTests(Base):
    def setUp(self):
        super().setUp()
        self.c.force_login(self.membro)

    def test_cria_com_codigo_vacinas_e_linha_do_tempo_automatica(self):
        r = self.c.post("/api/instituicao/caes/", payload(), format="json")
        self.assertEqual(r.status_code, 201, r.content)
        cao = Cao.objects.get(pk=r.json()["id"])
        self.assertRegex(cao.codigo, r"^CAO-\d{4}-\d{4}$")
        self.assertEqual(cao.municipio, self.mun)
        self.assertEqual(cao.pelagem_cor, "preta")
        self.assertEqual(cao.interno_baia, "B-02")
        tipos = set(cao.historico.values_list("tipo", flat=True))
        self.assertTrue({"entrada", "vacina", "vermifugo"} <= tipos, tipos)

    def test_edicao_gera_eventos_so_do_que_mudou(self):
        r = self.c.post("/api/instituicao/caes/", payload(), format="json")
        id_ = r.json()["id"]
        antes = EventoHistorico.objects.filter(cao_id=id_).count()
        # Reenviar a mesma vacina não gera evento novo; castração e dose nova geram.
        vacinas = payload()["vacinas"] + [{"nome": "V10", "dose": "2ª dose", "aplicada_em": "2026-12-20",
                                            "prevista": None, "veterinario": ""}]
        r = self.c.patch(f"/api/instituicao/caes/{id_}/", {"castrado": True, "castracao": {"data": "2026-12-21"},
                                                           "vacinas": vacinas}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        novos = list(EventoHistorico.objects.filter(cao_id=id_).order_by("id").values_list("tipo", flat=True)[antes:])
        self.assertEqual(sorted(novos), ["castracao", "vacina"])
        self.assertEqual(len(r.json()["vacinas"]), 2)

    def test_situacao_manual_so_disponivel_ou_tratamento(self):
        url = f"/api/instituicao/caes/{self.cao.pk}/"
        self.assertEqual(self.c.patch(url, {"situacao": "adotado"}, format="json").status_code, 400)
        r = self.c.patch(url, {"situacao": "tratamento"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertTrue(self.cao.historico.filter(tipo="tratamento").exists())

    def test_outra_ong_nao_ve_nem_edita(self):
        outra = fab.ong("Outra ONG")
        intruso = fab.usuario("instituicao", instituicao=outra)
        self.c.force_login(intruso)
        self.assertEqual(self.c.get("/api/instituicao/caes/").json(), [])
        self.assertEqual(self.c.get(f"/api/instituicao/caes/{self.cao.pk}/").status_code, 404)
        self.assertEqual(self.c.patch(f"/api/instituicao/caes/{self.cao.pk}/", {"nome": "X"}, format="json").status_code, 404)
        self.assertEqual(self.c.delete(f"/api/instituicao/caes/{self.cao.pk}/").status_code, 404)

    def test_cidadao_fiscal_e_visitante_nao_acessam(self):
        for u in (fab.usuario("cidadao"), fab.usuario("fiscal")):
            self.c.force_login(u)
            self.assertEqual(self.c.get("/api/instituicao/caes/").status_code, 403)
            self.assertEqual(self.c.post("/api/instituicao/caes/", payload(), format="json").status_code, 403)
        self.c.logout()
        self.assertEqual(self.c.get("/api/instituicao/caes/").status_code, 403)

    def test_membro_ve_dados_internos(self):
        r = self.c.get(f"/api/instituicao/caes/?codigo={self.cao.codigo}")
        self.assertEqual(r.json()[0]["interno"]["local_encontrado"], "Rua secreta, 123")

    def test_exclusao(self):
        self.assertEqual(self.c.delete(f"/api/instituicao/caes/{self.cao.pk}/").status_code, 204)

    def test_exclusao_bloqueada_com_pedido(self):
        cid = fab.usuario("cidadao")
        adocao.criar_pedido(adotante=cid, cao=self.cao, versao_termo=VERSOES["termo_adocao"],
                            versao_privacidade=VERSOES["politica_privacidade"],
                            dados=dict(municipio=self.mun, moradia="casa", imovel="proprio", motivo="Quero muito"))
        self.assertEqual(self.c.delete(f"/api/instituicao/caes/{self.cao.pk}/").status_code, 409)

    def test_validacoes(self):
        r = self.c.post("/api/instituicao/caes/", payload(nascimento="2999-01-01", peso_kg=0), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("nascimento", r.json())
        self.assertIn("peso_kg", r.json())
        r = self.c.post("/api/instituicao/caes/", payload(municipio="Agudo"), format="json")
        self.assertEqual(r.status_code, 400)  # município inexistente/inativo

    def test_evento_manual(self):
        r = self.c.post(f"/api/instituicao/caes/{self.cao.pk}/eventos/",
                        {"tipo": "tratamento", "descricao": "Início do tratamento de pele", "responsavel": "Dr. Paulo"},
                        format="json")
        self.assertEqual(r.status_code, 201)
        self.assertTrue(self.cao.historico.filter(descricao="Início do tratamento de pele", automatico=False).exists())


class FotosTests(Base):
    def setUp(self):
        super().setUp()
        self.c.force_login(self.membro)
        self.url = f"/api/instituicao/caes/{self.cao.pk}/fotos/"

    def test_upload_primeira_vira_principal_e_aparece_na_vitrine(self):
        r = self.c.post(self.url, {"arquivo": fab.imagem(), "posicao": "50% 20%"}, format="multipart")
        self.assertEqual(r.status_code, 201, r.content)
        self.assertTrue(r.json()["principal"])
        r2 = self.c.post(self.url, {"arquivo": fab.imagem("b.jpg", "JPEG"), "principal": "true"}, format="multipart")
        self.assertTrue(r2.json()["principal"])
        ficha = APIClient().get(f"/api/caes/{self.cao.codigo}/").json()
        self.assertEqual(ficha["foto"]["arquivo"], r2.json()["arquivo"])
        self.assertEqual(sum(f["principal"] for f in ficha["fotos"]), 1)

    def test_arquivo_falso_e_recusado(self):
        from django.core.files.uploadedfile import SimpleUploadedFile
        r = self.c.post(self.url, {"arquivo": SimpleUploadedFile("x.jpg", b"texto")}, format="multipart")
        self.assertEqual(r.status_code, 400)

    @override_settings(AUDOTA_UPLOAD_MAX_IMAGEM_MB=0)
    def test_limite_de_tamanho(self):
        r = self.c.post(self.url, {"arquivo": fab.imagem()}, format="multipart")
        self.assertEqual(r.status_code, 400)
        self.assertIn("limite", json.dumps(r.json(), ensure_ascii=False))

    def test_apagar_principal_promove_outra(self):
        a = self.c.post(self.url, {"arquivo": fab.imagem()}, format="multipart").json()
        b = self.c.post(self.url, {"arquivo": fab.imagem()}, format="multipart").json()
        self.assertEqual(self.c.delete(f"/api/instituicao/fotos/{a['id']}/").status_code, 204)
        self.assertTrue(self.cao.fotos.get(pk=b["id"]).principal)

    def test_outra_ong_nao_mexe_na_foto(self):
        a = self.c.post(self.url, {"arquivo": fab.imagem()}, format="multipart").json()
        self.c.force_login(fab.usuario("instituicao", instituicao=fab.ong("Outra")))
        self.assertEqual(self.c.delete(f"/api/instituicao/fotos/{a['id']}/").status_code, 404)
