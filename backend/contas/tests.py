import re

from django.contrib.auth.tokens import default_token_generator
from django.core import mail
from django.test import TestCase, override_settings
from django.utils.encoding import force_bytes
from django.utils.http import urlsafe_base64_encode
from rest_framework.test import APIClient

from core import fabricas as fab

from .cpf import cpf_valido, mascarar_cpf
from .documentos import VERSOES
from .models import Consentimento, Usuario
from .permissoes import EhCidadaoVerificado, EhFiscal, EhMembroInstituicao
from .tokens import gerar_token


def dados_cadastro(**extra):
    d = {"nome": "Maria da Silva", "email": "Maria@Exemplo.com", "senha": "uma-senha-bem-forte",
         "cpf": "529.982.247-25", "telefone": "(55) 99999-0000",
         "aceite_termos_uso": VERSOES["termos_uso"], "aceite_politica_privacidade": VERSOES["politica_privacidade"]}
    d.update(extra)
    return d


class CpfTests(TestCase):
    def test_validacao(self):
        self.assertTrue(cpf_valido("529.982.247-25"))
        self.assertTrue(cpf_valido("11144477735"))
        self.assertFalse(cpf_valido("529.982.247-24"))  # dígito errado
        self.assertFalse(cpf_valido("111.111.111-11"))  # todos iguais
        self.assertFalse(cpf_valido("123"))

    def test_mascara(self):
        self.assertEqual(mascarar_cpf("52998224725"), "***.982.247-**")


class CadastroTests(TestCase):
    def setUp(self):
        self.c = APIClient()

    def test_cadastro_valido_cria_cidadao_nao_verificado_com_consentimentos_e_email(self):
        # E-mails saem só depois do commit (core/emails.py); no teste, executamos esses callbacks.
        with self.captureOnCommitCallbacks(execute=True):
            r = self.c.post("/api/auth/cadastro/", dados_cadastro(), format="json")
        self.assertEqual(r.status_code, 201, r.content)
        u = Usuario.objects.get(email="maria@exemplo.com")
        self.assertEqual(u.papel, "cidadao")
        self.assertEqual(u.cpf, "52998224725")
        self.assertEqual(u.telefone, "55999990000")
        self.assertEqual(u.nivel_verificacao, "nenhum")
        self.assertIsNone(u.email_confirmado_em)
        self.assertEqual(set(Consentimento.objects.filter(usuario=u).values_list("documento", flat=True)),
                         {"termos_uso", "politica_privacidade"})
        self.assertEqual(len(mail.outbox), 1)
        self.assertIn("confirmar-email?token=", mail.outbox[0].body)

    def test_cpf_invalido(self):
        r = self.c.post("/api/auth/cadastro/", dados_cadastro(cpf="529.982.247-24"), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()["cpf"], ["CPF inválido."])

    def test_cpf_e_email_duplicados(self):
        self.c.post("/api/auth/cadastro/", dados_cadastro(), format="json")
        r = self.c.post("/api/auth/cadastro/", dados_cadastro(email="outro@x.com"), format="json")
        self.assertIn("cpf", r.json())
        r = self.c.post("/api/auth/cadastro/", dados_cadastro(cpf="11144477735"), format="json")
        self.assertIn("email", r.json())

    def test_telefone_e_senha_fraca(self):
        r = self.c.post("/api/auth/cadastro/", dados_cadastro(telefone="1234", senha="123"), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("telefone", r.json())

    def test_versao_desatualizada_dos_termos_e_recusada(self):
        r = self.c.post("/api/auth/cadastro/", dados_cadastro(aceite_termos_uso="0.1"), format="json")
        self.assertEqual(r.status_code, 400)
        self.assertIn("aceite_termos_uso", r.json())

    def test_cadastro_exige_csrf(self):
        c = APIClient(enforce_csrf_checks=True)
        r = c.post("/api/auth/cadastro/", dados_cadastro(), format="json")
        self.assertEqual(r.status_code, 403)
        c.get("/api/auth/csrf/")
        token = c.cookies["csrftoken"].value
        r = c.post("/api/auth/cadastro/", dados_cadastro(), format="json", HTTP_X_CSRFTOKEN=token)
        self.assertEqual(r.status_code, 201)


class ConfirmacaoELoginTests(TestCase):
    def setUp(self):
        self.c = APIClient()
        with self.captureOnCommitCallbacks(execute=True):
            self.c.post("/api/auth/cadastro/", dados_cadastro(), format="json")
        self.u = Usuario.objects.get(email="maria@exemplo.com")

    def test_login_bloqueado_antes_de_confirmar(self):
        r = self.c.post("/api/auth/login/", {"email": "maria@exemplo.com", "senha": "uma-senha-bem-forte"}, format="json")
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()["codigo"], "email_nao_confirmado")

    def test_confirmar_libera_login_e_vira_verificado_fraco(self):
        token = re.search(r"token=(\S+)", mail.outbox[0].body).group(1)
        r = self.c.post("/api/auth/confirmar-email/", {"token": token}, format="json")
        self.assertEqual(r.status_code, 200)
        self.u.refresh_from_db()
        self.assertEqual(self.u.nivel_verificacao, "fraco")
        r = self.c.post("/api/auth/login/", {"email": "MARIA@exemplo.com", "senha": "uma-senha-bem-forte"}, format="json")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["cpf_mascarado"], "***.982.247-**")
        self.assertNotIn("cpf", r.json())
        self.assertEqual(self.c.get("/api/auth/eu/").json()["papel"], "cidadao")
        self.c.post("/api/auth/logout/")
        self.assertEqual(self.c.get("/api/auth/eu/").status_code, 403)

    def test_token_adulterado_ou_vencido(self):
        r = self.c.post("/api/auth/confirmar-email/", {"token": gerar_token(self.u) + "x"}, format="json")
        self.assertEqual(r.status_code, 400)
        with override_settings(AUDOTA_CONFIRMACAO_EMAIL_DIAS=-1):
            r = self.c.post("/api/auth/confirmar-email/", {"token": gerar_token(self.u)}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_senha_errada(self):
        r = self.c.post("/api/auth/login/", {"email": "maria@exemplo.com", "senha": "errada"}, format="json")
        self.assertEqual(r.status_code, 400)

    def test_reenvio_nao_revela_se_email_existe(self):
        with self.captureOnCommitCallbacks(execute=True):
            r1 = self.c.post("/api/auth/reenviar-confirmacao/", {"email": "maria@exemplo.com"}, format="json")
            r2 = self.c.post("/api/auth/reenviar-confirmacao/", {"email": "naoexiste@x.com"}, format="json")
        self.assertEqual(r1.json(), r2.json())
        self.assertEqual(len(mail.outbox), 2)  # cadastro + 1 reenvio


class SenhaTests(TestCase):
    def test_redefinir_senha_uma_vez(self):
        u = fab.usuario()
        uid = urlsafe_base64_encode(force_bytes(u.pk))
        token = default_token_generator.make_token(u)
        c = APIClient()
        r = c.post("/api/auth/senha/redefinir/", {"uid": uid, "token": token, "senha": "nova-senha-forte-1"}, format="json")
        self.assertEqual(r.status_code, 200)
        r = c.post("/api/auth/senha/redefinir/", {"uid": uid, "token": token, "senha": "outra-senha-forte-2"}, format="json")
        self.assertEqual(r.status_code, 400)
        self.assertTrue(c.login(username=u.email, password="nova-senha-forte-1"))

    def test_esqueci_envia_email(self):
        u = fab.usuario()
        with self.captureOnCommitCallbacks(execute=True):
            APIClient().post("/api/auth/senha/esqueci/", {"email": u.email}, format="json")
        self.assertIn("redefinir-senha?uid=", mail.outbox[0].body)


class PermissoesPorAtorTests(TestCase):
    """Cada classe de permissão aceita só o seu ator."""

    def _req(self, u):
        return type("R", (), {"user": u})()

    def test_classes(self):
        cid, ong, fis = fab.usuario("cidadao"), fab.usuario("instituicao"), fab.usuario("fiscal")
        nao_verificado = fab.usuario("cidadao", nivel_verificacao="nenhum")
        casos = [
            (EhCidadaoVerificado, {cid: True, ong: False, fis: False, nao_verificado: False}),
            (EhMembroInstituicao, {cid: False, ong: True, fis: False}),
            (EhFiscal, {cid: False, ong: False, fis: True}),
        ]
        for classe, esperado in casos:
            for u, ok in esperado.items():
                self.assertEqual(classe().has_permission(self._req(u), None), ok, f"{classe.__name__} {u.papel}")


class PublicoTests(TestCase):
    def test_municipios_so_ativos(self):
        fab.municipio("São João do Polêsine", ativo=True)
        fab.municipio("Agudo", ativo=False)
        r = APIClient().get("/api/municipios/")
        self.assertEqual([m["nome"] for m in r.json()], ["São João do Polêsine"])

    def test_documentos(self):
        self.assertEqual(APIClient().get("/api/documentos/").json(), VERSOES)

    def test_admin_nao_mostra_cpf_completo(self):
        admin = Usuario.objects.create_superuser(email="adm@x.local", password="x")
        cid = fab.usuario("cidadao")
        c = APIClient()
        c.force_login(admin)
        html = c.get(f"/admin/contas/usuario/{cid.pk}/change/").content.decode()
        self.assertNotIn(cid.cpf, html)
        self.assertIn(cid.cpf_mascarado, html)
