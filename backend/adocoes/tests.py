from django.core import mail
from django.test import TestCase
from rest_framework.test import APIClient

from acompanhamentos.models import MarcoAcompanhamento
from contas.documentos import VERSOES
from contas.models import Consentimento
from core import fabricas as fab

from .models import PedidoAdocao


def pedido_payload(cao, **extra):
    d = {"cao_id": cao.pk, "municipio": "São João do Polêsine", "moradia": "casa", "imovel": "proprio",
         "tem_quintal": True, "outros_animais": "Um gato", "motivo": "Queremos muito um companheiro.",
         "aceite_termo_adocao": VERSOES["termo_adocao"], "aceite_politica_privacidade": VERSOES["politica_privacidade"]}
    d.update(extra)
    return d


class Base(TestCase):
    def setUp(self):
        self.mun = fab.municipio()
        self.ong = fab.ong(mun=self.mun)
        self.membro = fab.usuario("instituicao", instituicao=self.ong)
        self.cao = fab.cao(self.ong, self.membro)
        self.cid = fab.usuario("cidadao")
        self.c = APIClient()

    def pedir(self, cidadao=None, cao=None, **extra):
        self.c.force_login(cidadao or self.cid)
        return self.c.post("/api/pedidos/", pedido_payload(cao or self.cao, **extra), format="json")

    def como(self, u):
        self.c.force_login(u)
        return self.c


class CriacaoTests(Base):
    def test_cria_pedido_com_protocolo_consentimentos_e_cao_em_adocao(self):
        with self.captureOnCommitCallbacks(execute=True):
            r = self.pedir()
        self.assertEqual(r.status_code, 201, r.content)
        self.assertRegex(r.json()["protocolo"], r"^ADO-\d{4}-\d{4}$")
        self.assertEqual(r.json()["status"], "novo")
        self.assertNotIn("adotante_contato", r.json())
        p = PedidoAdocao.objects.get()
        self.assertEqual(set(Consentimento.objects.filter(pedido=p).values_list("documento", flat=True)),
                         {"termo_adocao", "politica_privacidade"})
        self.cao.refresh_from_db()
        self.assertEqual(self.cao.situacao, "em_adocao")
        self.assertEqual(mail.outbox[0].to, [self.ong.email])

    def test_sem_verificacao_ou_sem_login(self):
        nao_verif = fab.usuario("cidadao", nivel_verificacao="nenhum")
        self.assertEqual(self.pedir(cidadao=nao_verif).status_code, 403)
        self.c.logout()
        self.assertEqual(self.c.post("/api/pedidos/", pedido_payload(self.cao), format="json").status_code, 403)

    def test_ong_e_fiscal_nao_criam_pedido(self):
        self.assertEqual(self.como(self.membro).post("/api/pedidos/", pedido_payload(self.cao), format="json").status_code, 403)
        self.assertEqual(self.como(fab.usuario("fiscal")).get("/api/pedidos/").status_code, 403)

    def test_regras(self):
        self.pedir()
        self.assertEqual(self.pedir().status_code, 400)  # já tem pedido aberto para este cão
        doente = fab.cao(self.ong, nome="Doente", situacao="tratamento")
        self.assertEqual(self.pedir(cao=doente).status_code, 400)
        self.assertEqual(self.pedir(cao=fab.cao(self.ong), aceite_termo_adocao="0.0").status_code, 400)
        fab.municipio("Agudo", ativo=False)
        self.assertEqual(self.pedir(cao=fab.cao(self.ong), municipio="Agudo").status_code, 400)


class IsolamentoTests(Base):
    def test_cidadao_nao_ve_pedido_de_outro(self):
        pid = self.pedir().json()["id"]
        outro = self.como(fab.usuario("cidadao"))
        self.assertEqual(outro.get("/api/pedidos/").json(), [])
        self.assertEqual(outro.get(f"/api/pedidos/{pid}/").status_code, 404)
        self.assertEqual(outro.post(f"/api/pedidos/{pid}/cancelar/").status_code, 404)

    def test_ong_ve_contato_com_cpf_mascarado_e_outra_ong_nao_ve(self):
        pid = self.pedir().json()["id"]
        r = self.como(self.membro).get(f"/api/pedidos/{pid}/").json()
        self.assertEqual(r["adotante_contato"]["cpf_mascarado"], self.cid.cpf_mascarado)
        self.assertNotIn(self.cid.cpf, str(r))
        intruso = fab.usuario("instituicao", instituicao=fab.ong("Outra"))
        self.assertEqual(self.como(intruso).get(f"/api/pedidos/{pid}/").status_code, 404)

    def test_cidadao_nao_aprova_o_proprio_pedido(self):
        pid = self.pedir().json()["id"]
        self.assertEqual(self.c.post(f"/api/pedidos/{pid}/aprovar/").status_code, 403)


class FluxoTests(Base):
    def test_fluxo_completo_ate_marcos(self):
        pid = self.pedir().json()["id"]
        ong = self.como(self.membro)
        self.assertEqual(ong.post(f"/api/pedidos/{pid}/analisar/").json()["status"], "em_analise")
        self.assertEqual(ong.post(f"/api/pedidos/{pid}/aprovar/").json()["status"], "aprovado")
        # O membro da ONG não conclui: quem aceita o termo é o adotante.
        self.assertEqual(ong.post(f"/api/pedidos/{pid}/concluir/", {"aceite_termo_adocao": VERSOES["termo_adocao"]}).status_code, 403)
        cid = self.como(self.cid)
        r = cid.post(f"/api/pedidos/{pid}/concluir/", {"aceite_termo_adocao": VERSOES["termo_adocao"]}, format="json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["status"], "concluido")
        self.cao.refresh_from_db()
        self.assertEqual(self.cao.situacao, "adotado")
        self.assertIsNotNone(self.cao.adotado_em)
        self.assertTrue(self.cao.historico.filter(tipo="adocao").exists())
        self.assertNotIn(self.cid.nome, self.cao.historico.get(tipo="adocao").descricao)  # linha do tempo é pública
        self.assertEqual(sorted(MarcoAcompanhamento.objects.filter(adocao_id=pid).values_list("tipo", flat=True)),
                         ["ano_1", "mes_1", "mes_6"])
        self.assertTrue(Consentimento.objects.filter(pedido_id=pid, contexto="conclusao").exists())
        # Transição inválida depois de concluído.
        self.assertEqual(cid.post(f"/api/pedidos/{pid}/cancelar/").status_code, 409)

    def test_concluir_sem_aprovacao_e_409(self):
        pid = self.pedir().json()["id"]
        r = self.c.post(f"/api/pedidos/{pid}/concluir/", {"aceite_termo_adocao": VERSOES["termo_adocao"]}, format="json")
        self.assertEqual(r.status_code, 409)

    def test_aprovar_recusa_os_outros_pedidos_do_cao(self):
        p1 = self.pedir().json()["id"]
        outro = fab.usuario("cidadao")
        p2 = self.pedir(cidadao=outro).json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{p1}/aprovar/")
        self.assertEqual(PedidoAdocao.objects.get(pk=p2).status, "recusado")

    def test_recusar_ultimo_pedido_libera_o_cao(self):
        pid = self.pedir().json()["id"]
        r = self.como(self.membro).post(f"/api/pedidos/{pid}/recusar/", {"motivo": "Perfil não combina"}, format="json")
        self.assertEqual(r.json()["motivo_recusa"], "Perfil não combina")
        self.cao.refresh_from_db()
        self.assertEqual(self.cao.situacao, "disponivel")

    def test_cancelar_pelo_adotante(self):
        pid = self.pedir().json()["id"]
        self.assertEqual(self.c.post(f"/api/pedidos/{pid}/cancelar/").json()["status"], "cancelado")
        self.cao.refresh_from_db()
        self.assertEqual(self.cao.situacao, "disponivel")


class RelatorioTests(Base):
    def test_permissoes(self):
        self.assertEqual(self.como(self.cid).get("/api/relatorios/adocoes/").status_code, 403)
        self.assertEqual(self.como(self.membro).get("/api/relatorios/adocoes/").status_code, 200)
        self.assertEqual(self.como(fab.usuario("fiscal")).get("/api/relatorios/adocoes/").status_code, 200)
