"""
Fábricas de objetos para os TESTES (não usar em produção).
Criam o mínimo necessário com valores padrão, para cada teste mostrar só o que importa.
"""
import io
from datetime import date
from decimal import Decimal

from django.core.files.uploadedfile import SimpleUploadedFile
from django.utils import timezone
from PIL import Image

from caes.servicos import criar_cao
from contas.models import Usuario
from instituicoes.models import Instituicao
from municipios.models import Municipio

SENHA = "senha-de-teste-123"
_seq_cpf = 100000000


def _proximo_cpf() -> str:
    """Gera CPFs VÁLIDOS em sequência (calcula os dois dígitos verificadores)."""
    global _seq_cpf
    _seq_cpf += 1
    base = [int(x) for x in str(_seq_cpf)]
    for tamanho in (9, 10):
        soma = sum(d * (tamanho + 1 - i) for i, d in enumerate(base[:tamanho]))
        base.append((soma * 10) % 11 % 10)
    return "".join(map(str, base))


def municipio(nome="São João do Polêsine", ativo=True):
    return Municipio.objects.get_or_create(nome=nome, defaults={"slug": nome.lower().replace(" ", "-"), "ativo": ativo})[0]


def ong(nome="ONG Teste", mun=None):
    return Instituicao.objects.create(nome=nome, municipio=mun or municipio(), email="ong@teste.local")


def usuario(papel="cidadao", email=None, **extra):
    padrao = {"nome": f"Pessoa {papel}", "telefone": "55999990000", "email_confirmado_em": timezone.now()}
    if papel == "cidadao":
        padrao.update(cpf=_proximo_cpf(), nivel_verificacao="fraco")
    if papel == "instituicao" and "instituicao" not in extra:
        padrao["instituicao"] = ong()
    if papel == "fiscal" and "municipio" not in extra:
        padrao["municipio"] = municipio()
    padrao.update(extra)
    email = email or f"{papel}-{_proximo_cpf()}@teste.local"
    return Usuario.objects.create_user(email=email, password=SENHA, papel=papel, **padrao)


def cao(instituicao, membro=None, **extra):
    dados = dict(nome="Rex", sexo="macho", porte="medio", nascimento=date(2023, 1, 1), peso_kg=Decimal("10"),
                 pelagem_cor="caramelo", interno_local_encontrado="Rua secreta, 123",
                 interno_contato_resgate="55988887777", interno_observacoes="Observação interna sigilosa",
                 interno_baia="B-99", interno_resgatado_por="Fulano Resgatador")
    dados.update(extra)
    return criar_cao(dados, [], instituicao=instituicao, usuario=membro)


def imagem(nome="foto.png", formato="PNG", tamanho=(20, 20)):
    buf = io.BytesIO()
    Image.new("RGB", tamanho, (200, 120, 40)).save(buf, formato)
    tipo = {"PNG": "image/png", "JPEG": "image/jpeg"}.get(formato, "application/octet-stream")
    return SimpleUploadedFile(nome, buf.getvalue(), content_type=tipo)


def video(nome="video.mp4"):
    # Cabeçalho mínimo de MP4: 4 bytes de tamanho + "ftyp" + marca.
    return SimpleUploadedFile(nome, b"\x00\x00\x00\x18ftypmp42" + b"\x00" * 100, content_type="video/mp4")
