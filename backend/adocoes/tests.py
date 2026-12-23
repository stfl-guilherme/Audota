from datetime import timedelta
from unittest import mock

from django.core import mail
from django.test import TestCase
from django.utils import timezone
from rest_framework.test import APIClient

from acompanhamentos.models import MarcoAcompanhamento
from contas.documentos import VERSOES
from contas.models import Consentimento
from core import fabricas as fab
from core.utils import somar_meses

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
    def concluir(self, pid, usuario=None, **dados):
        return self.como(usuario or self.membro).post(f"/api/pedidos/{pid}/concluir/", dados, format="json")

    def test_fluxo_completo_ate_marcos(self):
        pid = self.pedir().json()["id"]
        ong = self.como(self.membro)
        self.assertEqual(ong.post(f"/api/pedidos/{pid}/analisar/").json()["status"], "em_analise")
        self.assertEqual(ong.post(f"/api/pedidos/{pid}/aprovar/").json()["status"], "aprovado")
        r = self.concluir(pid)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["status"], "concluido")
        self.assertEqual(r.json()["data_entrega"], timezone.localdate().isoformat())  # padrão: hoje
        self.assertEqual(r.json()["concluido_por"], self.membro.nome)
        p = PedidoAdocao.objects.get(pk=pid)
        self.assertEqual(p.concluido_por, self.membro)
        self.cao.refresh_from_db()
        self.assertEqual(self.cao.situacao, "adotado")
        self.assertIsNotNone(self.cao.adotado_em)
        self.assertTrue(self.cao.historico.filter(tipo="adocao").exists())
        self.assertNotIn(self.cid.nome, self.cao.historico.get(tipo="adocao").descricao)  # linha do tempo é pública
        self.assertEqual(sorted(MarcoAcompanhamento.objects.filter(adocao_id=pid).values_list("tipo", flat=True)),
                         ["ano_1", "mes_1", "mes_6"])
        # Transição inválida depois de concluído.
        self.assertEqual(self.como(self.cid).post(f"/api/pedidos/{pid}/cancelar/").status_code, 409)

    def test_cidadao_nao_conclui(self):
        pid = self.pedir().json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{pid}/aprovar/")
        r = self.concluir(pid, usuario=self.cid, aceite_termo_adocao=VERSOES["termo_adocao"])
        self.assertEqual(r.status_code, 403)
        self.assertEqual(PedidoAdocao.objects.get(pk=pid).status, "aprovado")

    def test_ong_de_outro_cao_nao_conclui(self):
        pid = self.pedir().json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{pid}/aprovar/")
        intruso = fab.usuario("instituicao", instituicao=fab.ong("Outra ONG"))
        self.assertEqual(self.concluir(pid, usuario=intruso).status_code, 404)
        self.assertEqual(PedidoAdocao.objects.get(pk=pid).status, "aprovado")

    def test_concluir_sem_aprovacao_e_409(self):
        pid = self.pedir().json()["id"]
        self.assertEqual(self.concluir(pid).status_code, 409)

    def test_data_de_entrega_futura_e_rejeitada(self):
        pid = self.pedir().json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{pid}/aprovar/")
        amanha = timezone.localdate() + timedelta(days=1)
        r = self.concluir(pid, data_entrega=amanha.isoformat())
        self.assertEqual(r.status_code, 400)
        self.assertIn("futuro", r.json()["detail"])
        self.assertEqual(PedidoAdocao.objects.get(pk=pid).status, "aprovado")

    def test_data_de_entrega_anterior_a_aprovacao_e_rejeitada(self):
        pid = self.pedir().json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{pid}/aprovar/")
        ontem = timezone.localdate() - timedelta(days=1)
        self.assertEqual(self.concluir(pid, data_entrega=ontem.isoformat()).status_code, 400)

    def test_marcos_contam_da_data_de_entrega(self):
        pid = self.pedir().json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{pid}/aprovar/")
        # Aprovado há 20 dias, entregue há 15, registrado no sistema hoje.
        PedidoAdocao.objects.filter(pk=pid).update(decidido_em=timezone.now() - timedelta(days=20))
        entrega = timezone.localdate() - timedelta(days=15)
        r = self.concluir(pid, data_entrega=entrega.isoformat())
        self.assertEqual(r.status_code, 200, r.content)
        previstos = dict(MarcoAcompanhamento.objects.filter(adocao_id=pid).values_list("tipo", "previsto_para"))
        self.assertEqual(previstos, {"mes_1": somar_meses(entrega, 1), "mes_6": somar_meses(entrega, 6),
                                     "ano_1": somar_meses(entrega, 12)})

    def test_termo_atualizado_bloqueia_conclusao_ate_novo_aceite(self):
        pid = self.pedir().json()["id"]
        self.como(self.membro).post(f"/api/pedidos/{pid}/aprovar/")
        with mock.patch.dict(VERSOES, {"termo_adocao": "2099.1"}):
            # As duas telas sabem que falta o novo aceite.
            self.assertTrue(self.como(self.membro).get(f"/api/pedidos/{pid}/").json()["termo_desatualizado"])
            self.assertTrue(self.como(self.cid).get(f"/api/pedidos/{pid}/").json()["termo_desatualizado"])
            r = self.concluir(pid)
            self.assertEqual(r.status_code, 400)
            self.assertIn("Termo de Adoção foi atualizado", r.json()["detail"])
            # Versão velha não serve para o novo aceite.
            cid = self.como(self.cid)
            self.assertEqual(cid.post(f"/api/pedidos/{pid}/aceitar-termo/", {"aceite_termo_adocao": "2026.1"},
                                      format="json").status_code, 400)
            r = cid.post(f"/api/pedidos/{pid}/aceitar-termo/", {"aceite_termo_adocao": "2099.1"}, format="json")
            self.assertEqual(r.status_code, 200, r.content)
            self.assertFalse(r.json()["termo_desatualizado"])
            self.assertTrue(Consentimento.objects.filter(pedido_id=pid, contexto="reaceite", versao="2099.1").exists())
            self.assertEqual(self.concluir(pid).status_code, 200)

    def test_ong_nao_aceita_termo_pelo_adotante(self):
        pid = self.pedir().json()["id"]
        r = self.como(self.membro).post(f"/api/pedidos/{pid}/aceitar-termo/",
                                        {"aceite_termo_adocao": VERSOES["termo_adocao"]}, format="json")
        self.assertEqual(r.status_code, 403)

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


class EsperaTests(Base):
    """Pedidos concorrentes do mesmo cão (docs/01-decisoes.md D18)."""

    def setUp(self):
        super().setUp()
        self.p1 = self.pedir().json()["id"]
        self.outro = fab.usuario("cidadao")
        self.p2 = self.pedir(cidadao=self.outro).json()["id"]
        self.ong = self.como(self.membro)

    def status(self, pid):
        return PedidoAdocao.objects.get(pk=pid).status

    def test_aprovar_coloca_os_outros_em_espera(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        self.assertEqual(self.status(self.p2), "em_espera")
        r = self.como(self.outro).get(f"/api/pedidos/{self.p2}/").json()
        self.assertEqual(r["status"], "em_espera")
        self.assertEqual(r["motivo_recusa"], "")

    def test_pedido_novo_com_aprovado_entra_em_espera(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        r = self.pedir(cidadao=fab.usuario("cidadao"))
        self.assertEqual(r.status_code, 201, r.content)
        self.assertEqual(r.json()["status"], "em_espera")

    def test_recusar_o_aprovado_devolve_os_outros_para_analise(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        self.ong.post(f"/api/pedidos/{self.p1}/recusar/", {"motivo": "Desistimos"}, format="json")
        self.assertEqual(self.status(self.p2), "em_analise")
        # Alerta para a ONG no painel.
        self.assertIsNotNone(self.ong.get(f"/api/pedidos/{self.p2}/").json()["retornou_da_espera_em"])
        self.cao.refresh_from_db()
        self.assertEqual(self.cao.situacao, "em_adocao")
        # O que voltou pode ser aprovado.
        self.assertEqual(self.ong.post(f"/api/pedidos/{self.p2}/aprovar/").json()["status"], "aprovado")

    def test_desistencia_do_aprovado_devolve_os_outros_para_analise(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        self.assertEqual(self.como(self.cid).post(f"/api/pedidos/{self.p1}/cancelar/").json()["status"], "cancelado")
        self.assertEqual(self.status(self.p2), "em_analise")

    def test_desistencia_de_quem_espera_nao_mexe_no_aprovado(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        self.assertEqual(self.como(self.outro).post(f"/api/pedidos/{self.p2}/cancelar/").status_code, 200)
        self.assertEqual(self.status(self.p1), "aprovado")

    def test_pedido_em_espera_nao_pode_ser_aprovado(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        self.assertEqual(self.ong.post(f"/api/pedidos/{self.p2}/aprovar/").status_code, 409)

    def test_concluir_recusa_os_em_espera(self):
        self.ong.post(f"/api/pedidos/{self.p1}/aprovar/")
        self.assertEqual(self.ong.post(f"/api/pedidos/{self.p1}/concluir/", {}, format="json").status_code, 200)
        p2 = PedidoAdocao.objects.get(pk=self.p2)
        self.assertEqual(p2.status, "recusado")
        self.assertEqual(p2.motivo_recusa, "Cão adotado por outra família")
        self.assertEqual(p2.decidido_por, self.membro)


class RelatorioTests(Base):
    def test_permissoes(self):
        self.assertEqual(self.como(self.cid).get("/api/relatorios/adocoes/").status_code, 403)
        self.assertEqual(self.como(self.membro).get("/api/relatorios/adocoes/").status_code, 200)
        self.assertEqual(self.como(fab.usuario("fiscal")).get("/api/relatorios/adocoes/").status_code, 200)
