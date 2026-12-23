"""
Dados de DESENVOLVIMENTO (fictícios). Uso: python manage.py seed_dev

- 9 municípios da Quarta Colônia (só São João do Polêsine ativo);
- 1 ONG fictícia com 2 membros;
- 12 cães baseados em src/data/seed.ts (fotos copiadas de public/caes/);
- 1 fiscal, 2 cidadãos e 1 superusuário;
- 1 adoção concluída há 45 dias (Bisteca: marco do 1º mês ATRASADO), 1 pedido novo e 1 denúncia.

Idempotente: rodar de novo não duplica nada. A senha de todos vem de SEED_SENHA_PADRAO (.env).
"""
from datetime import timedelta
from decimal import Decimal
from pathlib import Path

from django.conf import settings
from django.core.files import File
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone
from django.utils.text import slugify

from adocoes import servicos as adocao
from caes.models import Cao, EventoHistorico, FotoCao
from caes.servicos import criar_cao, registrar_evento
from contas.documentos import VERSOES
from contas.models import Consentimento, Usuario
from denuncias.servicos import criar_denuncia
from instituicoes.models import Instituicao
from municipios.models import Municipio

MUNICIPIOS = ["Agudo", "Dona Francisca", "Faxinal do Soturno", "Ivorá", "Nova Palma", "Pinhal Grande",
              "Restinga Seca", "São João do Polêsine", "Silveira Martins"]
ATIVO = "São João do Polêsine"
RAIZ_REPO = Path(settings.BASE_DIR).parent


def d(dias: int):
    """Data relativa a hoje (como diasAPartirDeHoje do seed.ts): os alertas sempre fazem sentido."""
    return timezone.localdate() + timedelta(days=dias)


def vacinas_em_dia():
    return [
        {"nome": "V10", "dose": "Reforço anual", "aplicada_em": d(-120), "prevista": d(245), "veterinario": "Dra. Júlia"},
        {"nome": "Antirrábica", "dose": "Reforço anual", "aplicada_em": d(-118), "prevista": d(247), "veterinario": "Dra. Júlia"},
    ]


def comportamento(temperamento, criancas="sim", caes="sim", gatos="nao_testado", energia=2, moradia="ambos", obs=""):
    return {"temperamento": temperamento, "convive_criancas": criancas, "convive_caes": caes, "convive_gatos": gatos,
            "energia": energia, "moradia_ideal": moradia, "observacoes_comportamento": obs}


# (foto, posição, dias desde o cadastro, dados) — espelha src/data/seed.ts
CAES = [
    ("pacoca.jpg", "50% 8%", 95, dict(
        nome="Paçoca", sexo="femea", porte="medio", nascimento=d(-760), peso_kg=Decimal("14"),
        raca_provavel="SRD (vira-lata caramelo)", avaliado_por="veterinario",
        pelagem_cor="caramelo", pelagem_cor_hex="#D98A3A", pelagem_queda="media", olhos="castanhos",
        sinais_particulares="Mancha clara no peito", sensibilidades=["Medo de fogos"],
        castrado=True, castracao_data=d(-80), vermifugo_ultima=d(-40), vermifugo_proxima=d(50),
        **comportamento(["calma", "carinhosa"], gatos="sim", obs="Adora colo e anda bem na guia. Dorme a noite toda."),
        interno_local_encontrado="Praça central de São João do Polêsine", interno_resgatado_por="Morador (João P.)",
        interno_baia="B-03"), vacinas_em_dia()),
    ("neve.jpg", "50% 40%", 210, dict(
        nome="Neve", sexo="femea", porte="grande", nascimento=d(-1100), peso_kg=Decimal("29"),
        raca_provavel="SRD, parece mistura de Dogo Argentino", pelagem_cor="branca", pelagem_cor_hex="#F4EFE6",
        olhos="castanho-claros", sinais_particulares="Manchas escuras no focinho e orelhas rosadas",
        sensibilidades=["Pele sensível ao sol", "Medo de fogos"], castrado=True, castracao_data=d(-190),
        vermifugo_ultima=d(-80), vermifugo_proxima=d(5), doencas=["Doença do carrapato (tratada em 2025)"],
        **comportamento(["tranquila", "protetora"], caes="nao", moradia="quintal",
                        obs="Prefere ser a única cachorra da casa. Muito obediente."),
        interno_como_chegou="entregue_pelo_tutor", interno_local_encontrado="Endereço do tutor anterior (restrito)",
        interno_resgatado_por="Tutor anterior", interno_baia="A-01",
        interno_observacoes="Tutor mudou para apartamento. Pedir que não tente reaver o animal."), vacinas_em_dia()),
    ("trovao.jpg", "50% 30%", 400, dict(
        nome="Trovão", sexo="macho", porte="grande", nascimento=d(-1500), peso_kg=Decimal("34"),
        raca_provavel="Pastor Alemão (provável, sem pedigree)", avaliado_por="veterinario",
        pelagem_cor="preta e marrom", pelagem_cor_hex="#3A2A20", pelagem_queda="muita", orelhas="em_pe",
        olhos="castanhos", sensibilidades=["Sensível ao calor"], castrado=True, castracao_data=d(-380),
        vermifugo_ultima=d(-30), vermifugo_proxima=d(60),
        **comportamento(["brincalhão", "agitado"], criancas="nao_testado", gatos="nao", energia=3, moradia="quintal",
                        obs="Precisa de espaço e de alguém com tempo para passeios longos."),
        interno_local_encontrado="Beira da RS-149", interno_resgatado_por="Voluntária (Elisa K.)",
        interno_estado_chegada="desnutrido", interno_baia="Canil 2"),
     [{"nome": "V10", "dose": "Reforço anual", "aplicada_em": d(-200), "prevista": d(165), "veterinario": "Dr. Paulo"},
      {"nome": "Antirrábica", "dose": "Reforço anual", "aplicada_em": d(-375), "prevista": d(-10), "veterinario": "Dr. Paulo"}]),
    ("pipoca.jpg", "50% 40%", 65, dict(
        nome="Pipoca", sexo="macho", porte="pequeno", nascimento=d(-125), peso_kg=Decimal("5"), raca_provavel="SRD",
        avaliado_por="veterinario", tamanho_adulto_esperado="medio", pelagem_cor="caramelo e branca",
        pelagem_cor_hex="#E3A35A", cauda="curta", olhos="castanhos", castrado=False,
        castracao_motivo_pendente="filhote — agendar aos 6 meses", vermifugo_ultima=d(-20), vermifugo_proxima=d(10),
        **comportamento(["brincalhão", "curioso"], gatos="sim", energia=3,
                        obs="Filhote cheio de energia, aprendendo a fazer as necessidades no jornal."),
        interno_local_encontrado="Caixa de papelão na frente da igreja", interno_resgatado_por="Marta R.",
        interno_baia="Lar temporário"),
     [{"nome": "V10", "dose": "1ª dose", "aplicada_em": d(-60), "prevista": None, "veterinario": "Dra. Júlia"},
      {"nome": "V10", "dose": "2ª dose", "aplicada_em": d(-39), "prevista": None, "veterinario": "Dra. Júlia"},
      {"nome": "V10", "dose": "3ª dose", "aplicada_em": None, "prevista": d(10), "veterinario": ""},
      {"nome": "Antirrábica", "dose": "1ª dose", "aplicada_em": None, "prevista": d(12), "veterinario": ""}]),
    ("bolacha.jpg", "45% 35%", 300, dict(
        nome="Bolacha", sexo="macho", porte="pequeno", nascimento=d(-3400), peso_kg=Decimal("9"),
        raca_provavel="SRD, parece mistura de Beagle", pelagem_cor="marrom", pelagem_cor_hex="#8A4E2A",
        olhos="castanho-escuros", sinais_particulares="Focinho grisalho", sensibilidades=["Sensível ao frio"],
        castrado=True, castracao_data=d(-290), vermifugo_ultima=d(-50), vermifugo_proxima=d(40),
        doencas=["Artrose leve"], cuidados_especiais="Ração para cães idosos; evitar escadas",
        **comportamento(["calmo", "dorminhoco"], gatos="sim", energia=1, moradia="apartamento",
                        obs="Ideal para quem quer companhia tranquila. Ótimo para apartamento.")), vacinas_em_dia()),
    ("chimarrao.jpg", "15% 50%", 150, dict(
        nome="Chimarrão", sexo="macho", porte="medio", nascimento=d(-3300), peso_kg=Decimal("18"), raca_provavel="SRD",
        pelagem_cor="rajada", pelagem_cor_hex="#6B4A2E", pelagem_queda="media", orelhas="em_pe", olhos="âmbar",
        sinais_particulares="Focinho grisalho", sensibilidades=["Sensível ao frio"], castrado=True,
        castracao_data=d(-140), vermifugo_ultima=d(-60), vermifugo_proxima=d(30),
        **comportamento(["tímido", "tranquilo", "leal"], criancas="nao_testado", energia=1,
                        obs="Desconfiado no início; depois que pega confiança, não sai do lado."),
        interno_baia="B-07"), vacinas_em_dia()),
    ("luna.jpg", "60% 30%", 28, dict(
        nome="Luna", sexo="femea", porte="medio", nascimento=d(-420), peso_kg=Decimal("12"), raca_provavel="SRD",
        avaliado_por="veterinario", pelagem_cor="branca com manchas pretas", pelagem_cor_hex="#F2EEE8",
        olhos="castanhos", sensibilidades=["Pele sensível"], situacao="tratamento", castrado=False,
        castracao_motivo_pendente="aguardando fim do tratamento de pele", vermifugo_ultima=d(-25),
        vermifugo_proxima=d(-2), doencas=["Sarna (em tratamento)"], cuidados_especiais="Banho medicamentoso 2x por semana",
        **comportamento(["inteligente", "agitada"], gatos="nao", energia=3, moradia="quintal",
                        obs="Muito esperta, aprende comandos rápido. Precisa de atividade."),
        interno_local_encontrado="Interior, Linha do Soturno", interno_resgatado_por="Equipe da ONG",
        interno_estado_chegada="machucado", interno_baia="Isolamento"),
     [{"nome": "V10", "dose": "1ª dose (adulto)", "aplicada_em": d(-25), "prevista": None, "veterinario": "Dr. Paulo"},
      {"nome": "V10", "dose": "Reforço", "aplicada_em": None, "prevista": d(-3), "veterinario": ""},
      {"nome": "Antirrábica", "dose": "Dose única", "aplicada_em": d(-25), "prevista": d(340), "veterinario": "Dr. Paulo"}]),
    ("feijao.jpg", "60% 40%", 240, dict(
        nome="Feijão", sexo="macho", porte="pequeno", nascimento=d(-800), peso_kg=Decimal("7"),
        raca_provavel="SRD, parece mistura de Dachshund (salsicha)", pelagem_cor="preta e marrom",
        pelagem_cor_hex="#1E1E22", olhos="castanhos", sensibilidades=["Medo de barulho"], castrado=True,
        castracao_data=d(-230), vermifugo_ultima=d(-10), vermifugo_proxima=d(80),
        **comportamento(["carinhoso", "sensível"], gatos="sim", moradia="apartamento",
                        obs="Pequeno no tamanho, gigante na curiosidade.")), vacinas_em_dia()),
    ("mel.jpg", "62% 40%", 120, dict(
        nome="Mel", sexo="femea", porte="medio", nascimento=d(-2300), peso_kg=Decimal("17"),
        raca_provavel="SRD de pelo longo", avaliado_por="veterinario", pelagem_cor="caramelo com preto",
        pelagem_cor_hex="#B9773A", pelagem_tipo="longa", pelagem_queda="muita", olhos="castanhos",
        sensibilidades=["Sensível ao calor"], castrado=True, castracao_data=d(-110), vermifugo_ultima=d(-15),
        vermifugo_proxima=d(75),
        **comportamento(["dócil", "carinhosa"], gatos="sim", moradia="quintal",
                        obs="Companheira para toda a família. Adora água.")), vacinas_em_dia()),
    ("bisteca.jpg", "50% 12%", 180, dict(
        nome="Bisteca", sexo="macho", porte="grande", nascimento=d(-2600), peso_kg=Decimal("24"),
        raca_provavel="SRD, parece mistura de Galgo", pelagem_cor="rajada", pelagem_cor_hex="#5A4A3A",
        olhos="castanho-claros", sinais_particulares="Peito branco e focinho grisalho",
        sensibilidades=["Sensível ao frio"], castrado=True, castracao_data=d(-170), vermifugo_ultima=d(-70),
        vermifugo_proxima=d(20), **comportamento(["brincalhão"])), vacinas_em_dia()),
    ("tobias.jpg", "50% 40%", 75, dict(
        nome="Tobias", sexo="macho", porte="medio", nascimento=d(-200), peso_kg=Decimal("11"),
        raca_provavel="SRD, parece mistura de Pastor Australiano", avaliado_por="veterinario",
        tamanho_adulto_esperado="medio", pelagem_cor="tricolor (marrom, caramelo e branco)", pelagem_cor_hex="#7A4528",
        pelagem_tipo="longa", pelagem_queda="muita", olhos="azuis", sensibilidades=["Estômago sensível"],
        castrado=False, castracao_motivo_pendente="filhote — castração agendada", vermifugo_ultima=d(-45),
        vermifugo_proxima=d(45), cuidados_especiais="Ração hipoalergênica",
        **comportamento(["brincalhão", "esperto"], energia=3, moradia="quintal",
                        obs="Aprende tudo rápido e não para quieto.")), vacinas_em_dia()),
    ("amora.jpg", "30% 40%", 330, dict(
        nome="Amora", sexo="femea", porte="pequeno", nascimento=d(-2600), peso_kg=Decimal("8"),
        raca_provavel="SRD, parece mistura de Jack Russell", pelagem_cor="branca", pelagem_cor_hex="#F5F1EA",
        olhos="castanho-escuros", sensibilidades=["Pele sensível ao sol"], castrado=False,
        castracao_motivo_pendente="aguardando avaliação cardíaca", vermifugo_ultima=d(-87), vermifugo_proxima=d(3),
        doencas=["Sopro cardíaco leve (em avaliação)"],
        **comportamento(["calma", "independente"], criancas="nao_testado", gatos="sim", energia=1, moradia="apartamento",
                        obs="Tranquila, gosta de tomar sol na janela."), interno_baia="B-01"), vacinas_em_dia()),
]


class Command(BaseCommand):
    help = "Cria dados fictícios de desenvolvimento (idempotente)."

    @transaction.atomic
    def handle(self, *args, **opts):
        senha = settings.SEED_SENHA_PADRAO
        agora = timezone.now()

        municipios = {}
        for nome in MUNICIPIOS:
            m, _ = Municipio.objects.get_or_create(nome=nome, defaults={"slug": slugify(nome), "ativo": nome == ATIVO})
            municipios[nome] = m
        sjp = municipios[ATIVO]

        ong, _ = Instituicao.objects.get_or_create(
            nome="ONG Patas do Polêsine (exemplo)",
            defaults={"tipo": "ong", "municipio": sjp, "responsavel": "Ana Zanini",
                      "telefone": "55900000001", "email": "contato@patas-exemplo.local"},
        )

        def usuario(email, nome, **extra):
            u = Usuario.objects.filter(email=email).first()
            if u:
                return u, False
            u = Usuario(email=email, nome=nome, email_confirmado_em=agora, **extra)
            u.set_password(senha)
            u.save()
            return u, True

        usuario("admin@audota.local", "Equipe Audota", papel="equipe", is_staff=True, is_superuser=True)
        membro, _ = usuario("ong@audota.local", "Ana Zanini", papel="instituicao", instituicao=ong, telefone="55900000001")
        usuario("ong2@audota.local", "Bruno Pippi", papel="instituicao", instituicao=ong, telefone="55900000002")
        usuario("fiscal@audota.local", "Fiscalização Ambiental", papel="fiscal", municipio=sjp, telefone="55900000010")
        cidadao, novo_cidadao = usuario("cidadao@audota.local", "Maria da Silva", papel="cidadao",
                                        cpf="52998224725", telefone="55999990000", nivel_verificacao="fraco")
        cidadao2, novo_cidadao2 = usuario("cidadao2@audota.local", "João Pereira", papel="cidadao",
                                          cpf="11144477735", telefone="55999990001", nivel_verificacao="fraco")
        for u, novo in ((cidadao, novo_cidadao), (cidadao2, novo_cidadao2)):
            if novo:
                for doc in ("termos_uso", "politica_privacidade"):
                    Consentimento.objects.create(usuario=u, documento=doc, versao=VERSOES[doc], contexto="cadastro")

        if ong.caes.exists():
            self.stdout.write(self.style.WARNING("Cães já cadastrados: nada a fazer."))
            return

        caes = {}
        for foto, posicao, dias, dados, vacinas in CAES:
            cao = criar_cao(dict(dados), vacinas, instituicao=ong, usuario=membro)
            # Volta o cadastro no tempo e completa a história (resgate) como no protótipo.
            cadastro = agora - timedelta(days=dias)
            Cao.objects.filter(pk=cao.pk).update(cadastrado_em=cadastro)
            cao.historico.filter(tipo=EventoHistorico.Tipo.ENTRADA).update(data=cadastro)
            chegou = "Entregue pelo tutor anterior" if cao.interno_como_chegou == "entregue_pelo_tutor" else "Resgatado na rua"
            registrar_evento(cao, EventoHistorico.Tipo.RESGATE, chegou, responsavel="Ana Zanini",
                             data=cadastro - timedelta(days=1), automatico=False)
            caminho = RAIZ_REPO / "public" / "caes" / foto
            if caminho.exists():
                with caminho.open("rb") as fh:
                    FotoCao.objects.create(cao=cao, arquivo=File(fh, name=foto), posicao=posicao, principal=True,
                                           enviado_por=membro)
            caes[cao.nome] = cao

        # Adoção concluída há 45 dias: o marco do 1º mês fica ATRASADO (alerta no painel).
        p = adocao.criar_pedido(adotante=cidadao, cao=caes["Bisteca"], versao_termo=VERSOES["termo_adocao"],
                                versao_privacidade=VERSOES["politica_privacidade"], dados=dict(
                                    municipio=sjp, moradia="casa", imovel="proprio", tem_quintal=True,
                                    outros_animais="Nenhum", motivo="Sempre quis um galguinho para correr no pátio."))
        adocao.aprovar(p, membro)
        quando = agora - timedelta(days=45)
        # A entrega não pode ser anterior à aprovação: volta a aprovação no tempo antes de concluir.
        type(p).objects.filter(pk=p.pk).update(decidido_em=quando - timedelta(days=2),
                                               criado_em=quando - timedelta(days=10))
        p.refresh_from_db()
        # A ONG conclui informando a data de entrega; os marcos contam desse dia.
        adocao.concluir(p, membro, data_entrega=timezone.localdate(quando))
        type(p).objects.filter(pk=p.pk).update(concluido_em=quando)
        Cao.objects.filter(pk=p.cao_id).update(adotado_em=quando)
        caes["Bisteca"].historico.filter(tipo=EventoHistorico.Tipo.ADOCAO).update(data=quando)

        # Pedido novo para a Paçoca.
        adocao.criar_pedido(adotante=cidadao, cao=caes["Paçoca"], versao_termo=VERSOES["termo_adocao"],
                            versao_privacidade=VERSOES["politica_privacidade"], dados=dict(
                                municipio=sjp, moradia="casa", imovel="proprio", tem_quintal=True,
                                outros_animais="Um gato castrado",
                                motivo="Moramos perto da ONG e nos apaixonamos pela Paçoca na feira de adoção."))

        # Denúncia do cidadão (a foto é a ilustração do mascote, só para ter um arquivo).
        foto = RAIZ_REPO / "public" / "mascote" / "caramelo-alerta.png"
        with foto.open("rb") as fh:
            criar_denuncia(denunciante=cidadao, fotos=[File(fh, name="denuncia.png")], dados=dict(
                municipio=sjp, tipo="acorrentado", endereco="Rua fictícia, 100 — Centro",
                referencia="Perto da praça", latitude=Decimal("-29.660000"), longitude=Decimal("-53.448000"),
                descricao="Cachorro preso em corrente curta o dia todo, sem sombra."))

        self.stdout.write(self.style.SUCCESS(
            f"Seed criado: {len(MUNICIPIOS)} municípios ({ATIVO} ativo), 1 ONG, {len(caes)} cães, "
            f"5 usuários + admin. Senha de todos: valor de SEED_SENHA_PADRAO."))
