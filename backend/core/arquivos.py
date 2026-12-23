"""
Validação e armazenamento de arquivos enviados (fotos e vídeos).

Regras (docs/01-decisoes.md T08):
- NÃO confiamos no Content-Type nem só na extensão enviados pelo navegador: conferimos também
  os primeiros bytes do arquivo ("assinatura"), e imagens precisam abrir no Pillow.
- O tamanho máximo vem do settings (AUDOTA_UPLOAD_MAX_IMAGEM_MB / AUDOTA_UPLOAD_MAX_VIDEO_MB),
  para o cliente poder mudar sem mexer no código.
"""
import os
import uuid

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.storage import storages
from django.utils.deconstruct import deconstructible
from PIL import Image

EXTENSOES_IMAGEM = {".jpg", ".jpeg", ".png", ".webp"}
EXTENSOES_VIDEO = {".mp4", ".mov", ".webm"}
FORMATOS_PILLOW = {"JPEG", "PNG", "WEBP"}
# HEIC/HEIF (padrão das fotos de iPhone) não é aceito no piloto: avisamos com uma mensagem clara.
EXTENSOES_HEIC = {".heic", ".heif"}
MSG_HEIC = ("Fotos HEIC/HEIF (padrão do iPhone) ainda não são aceitas. Envie em JPG: no iPhone, em "
            "Ajustes > Câmera > Formatos, escolha \"Mais compatível\", ou exporte a foto como JPG.")

MB = 1024 * 1024


def armazenamento_privado():
    """Usado como `storage=` nos FileField privados. É uma função para o Django ler o settings na hora."""
    return storages["privado"]


@deconstructible
class caminho_aleatorio:  # noqa: N801 (usado como função em upload_to=)
    """
    upload_to que troca o nome do arquivo por um UUID (o nome original pode conter dados pessoais,
    ex.: "foto_casa_maria_rua_x.jpg"). É uma classe @deconstructible para poder ir nas migrations.
    """

    def __init__(self, pasta: str):
        self.pasta = pasta

    def __call__(self, _instancia, nome_original):
        ext = os.path.splitext(nome_original)[1].lower()
        return f"{self.pasta}/{uuid.uuid4().hex}{ext}"

    def __eq__(self, outro):
        return isinstance(outro, caminho_aleatorio) and outro.pasta == self.pasta


def _extensao(arquivo) -> str:
    return os.path.splitext(getattr(arquivo, "name", "") or "")[1].lower()


def _assinatura_de_video(cabecalho: bytes) -> bool:
    # MP4 e MOV: "ftyp" a partir do 5º byte. WebM (Matroska): 1A 45 DF A3 no início.
    return cabecalho[4:8] == b"ftyp" or cabecalho[:4] == b"\x1a\x45\xdf\xa3"


def validar_imagem(arquivo) -> None:
    limite = settings.AUDOTA_UPLOAD_MAX_IMAGEM_MB
    if _extensao(arquivo) in EXTENSOES_HEIC:
        raise ValidationError(MSG_HEIC)
    if _extensao(arquivo) not in EXTENSOES_IMAGEM:
        raise ValidationError("Formato de imagem não aceito. Use JPG, PNG ou WebP.")
    if arquivo.size > limite * MB:
        raise ValidationError(f"A imagem passa do limite de {limite} MB.")
    try:
        arquivo.seek(0)
        with Image.open(arquivo) as img:
            formato = img.format
            img.verify()  # detecta arquivo corrompido ou que não é imagem de verdade
    except Exception as exc:  # Pillow levanta vários tipos diferentes
        raise ValidationError("O arquivo não é uma imagem válida.") from exc
    finally:
        arquivo.seek(0)
    if formato in {"HEIF", "HEIC", "AVIF"}:
        raise ValidationError(MSG_HEIC)
    if formato not in FORMATOS_PILLOW:
        raise ValidationError("Formato de imagem não aceito. Use JPG, PNG ou WebP.")


def validar_video(arquivo) -> None:
    limite = settings.AUDOTA_UPLOAD_MAX_VIDEO_MB
    if _extensao(arquivo) not in EXTENSOES_VIDEO:
        raise ValidationError("Formato de vídeo não aceito. Use MP4, MOV ou WebM.")
    if arquivo.size > limite * MB:
        raise ValidationError(f"O vídeo passa do limite de {limite} MB.")
    arquivo.seek(0)
    cabecalho = arquivo.read(16)
    arquivo.seek(0)
    if not _assinatura_de_video(cabecalho):
        raise ValidationError("O arquivo não é um vídeo válido.")


def classificar_midia(arquivo) -> str:
    """Valida e devolve "imagem" ou "video" (para o acompanhamento, que aceita os dois)."""
    ext = _extensao(arquivo)
    if ext in EXTENSOES_HEIC:
        raise ValidationError(MSG_HEIC)
    if ext in EXTENSOES_IMAGEM:
        validar_imagem(arquivo)
        return "imagem"
    if ext in EXTENSOES_VIDEO:
        validar_video(arquivo)
        return "video"
    raise ValidationError("Envie fotos (JPG, PNG, WebP) ou vídeos (MP4, MOV, WebM).")
