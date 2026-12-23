"""
Limpeza de metadados de fotos e vídeos (docs/06-lgpd.md, "Metadados de localização").

Fotos e vídeos de celular guardam o GPS de onde foram feitos: a foto do acompanhamento revela
onde a família mora e a da denúncia, onde o denunciante estava. Por isso TODO upload passa por
`limpar()` depois da validação (core/arquivos.py) e ANTES de ser salvo. Os três pontos de entrada
(foto de cão, fotos de denúncia, mídias do acompanhamento) chamam esta mesma função.

- Imagem (Pillow): aplica a orientação do EXIF nos pixels e regrava SEM EXIF, XMP, IPTC nem
  comentários/chunks de texto (o perfil de cor ICC é mantido). JPEG qualidade 90.
- Vídeo (ffmpeg): copia os streams de vídeo/áudio sem reencodar e descarta os metadados globais e
  de cada stream (inclusive `location` e `com.apple.quicktime.location.ISO6709`). Depois o
  ffprobe confere: se sobrou tag de localização, o vídeo é rejeitado.
  Sem ffmpeg ou com falha: rejeita se `EXIGIR_LIMPEZA_VIDEO` (produção); senão aceita o original
  com aviso no log (desenvolvimento).

O nome do arquivo salvo é aleatório (UUID), feito pelo `upload_to=caminho_aleatorio(...)`.
"""
import io
import json
import logging
import os
import shutil
import subprocess
import tempfile

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from PIL import Image, ImageOps

logger = logging.getLogger("audota.midia")

QUALIDADE_JPEG = 90
QUALIDADE_WEBP = 90
TEMPO_MAXIMO_FFMPEG = 180  # segundos

# Chaves de `Image.info` que guardam metadados. O ICC (perfil de cor) não identifica ninguém e fica.
INFO_METADADOS = {"exif", "xmp", "XML:com.adobe.xmp", "comment", "iptc", "photoshop", "adobe", "adobe_transform"}
# Tags de vídeo que são só estrutura do arquivo (marca do contêiner, nome do handler, idioma).
TAGS_ESTRUTURAIS_VIDEO = {"major_brand", "minor_version", "compatible_brands", "handler_name", "vendor_id",
                          "language", "duration"}

MSG_VIDEO_INDISPONIVEL = ("Não conseguimos preparar o vídeo agora. Tente de novo mais tarde ou envie fotos "
                          "no lugar do vídeo.")


def _extensao(arquivo) -> str:
    return os.path.splitext(getattr(arquivo, "name", "") or "")[1].lower()


def limpar(arquivo, tipo: str):
    """Ponto único de limpeza. `tipo` = "imagem" | "video". Devolve o arquivo a salvar."""
    if tipo == "imagem":
        return limpar_imagem(arquivo)
    if tipo == "video":
        return limpar_video(arquivo)
    raise ValueError(f"tipo de mídia desconhecido: {tipo}")


# ------------------------------------------------------------------ imagens

def _sem_metadados(img: Image.Image, formato: str) -> Image.Image:
    """Copia só os pixels para uma imagem nova: nada de `info`, EXIF em cache ou chunks de texto."""
    if formato == "JPEG":
        alvo = img.mode if img.mode in ("RGB", "L") else "RGB"
    else:
        tem_alfa = img.mode in ("RGBA", "LA", "PA") or "transparency" in img.info
        alvo = img.mode if img.mode in ("RGB", "RGBA", "L", "LA") else ("RGBA" if tem_alfa else "RGB")
    if img.mode != alvo:
        img = img.convert(alvo)
    return Image.frombytes(img.mode, img.size, img.tobytes())


def limpar_imagem(arquivo) -> ContentFile:
    """Imagem já validada (core.arquivos.validar_imagem) → JPEG/PNG/WebP regravado sem metadados."""
    arquivo.seek(0)
    try:
        with Image.open(arquivo) as original:
            formato = original.format
            icc = original.info.get("icc_profile")
            # Gira os pixels conforme a tag Orientation ANTES de jogar o EXIF fora (senão a foto "deita").
            girada = ImageOps.exif_transpose(original)
            limpa = _sem_metadados(girada, formato)
    except Exception as exc:  # Pillow levanta vários tipos (inclusive DecompressionBombError)
        raise ValidationError("O arquivo não é uma imagem válida.") from exc
    finally:
        arquivo.seek(0)

    buf = io.BytesIO()
    opcoes = {"icc_profile": icc} if icc else {}
    if formato == "JPEG":
        limpa.save(buf, "JPEG", quality=QUALIDADE_JPEG, **opcoes)
        ext = ".jpg"
    elif formato == "PNG":
        limpa.save(buf, "PNG", **opcoes)  # sem pnginfo: nenhum tEXt/iTXt/zTXt/eXIf
        ext = ".png"
    elif formato == "WEBP":
        limpa.save(buf, "WEBP", quality=QUALIDADE_WEBP, **opcoes)  # sem exif/xmp
        ext = ".webp"
    else:  # validar_imagem já barrou, mas não salvamos nada que não saibamos limpar
        raise ValidationError("Formato de imagem não aceito. Use JPG, PNG ou WebP.")
    return ContentFile(buf.getvalue(), name=f"imagem{ext}")


def metadados_da_imagem(conteudo) -> list[str]:
    """Nomes dos metadados encontrados (para testes e para o comando limpar_metadados_midia)."""
    conteudo.seek(0)
    try:
        with Image.open(conteudo) as img:
            achados = []
            exif = img.getexif()
            if exif:
                achados.append("exif")
                if exif.get_ifd(0x8825):
                    achados.append("gps")
            achados += sorted(k for k in img.info if k in INFO_METADADOS and k != "exif")
            achados += [f"texto:{k}" for k in sorted(getattr(img, "text", {}) or {})]
            return achados
    finally:
        conteudo.seek(0)


# ------------------------------------------------------------------ vídeos

def _ffmpeg_disponivel() -> bool:
    return bool(shutil.which("ffmpeg") and shutil.which("ffprobe"))


def tags_do_video(caminho: str) -> dict[str, str]:
    """Todas as tags (globais e de cada stream) lidas pelo ffprobe. Chave = tag, valor = conteúdo."""
    r = subprocess.run(
        ["ffprobe", "-v", "error", "-show_entries", "format_tags:stream_tags", "-of", "json", caminho],
        capture_output=True, text=True, timeout=TEMPO_MAXIMO_FFMPEG, check=True,
    )
    dados = json.loads(r.stdout or "{}")
    tags = dict(dados.get("format", {}).get("tags", {}))
    for s in dados.get("streams", []):
        tags.update(s.get("tags", {}))
    return tags


def tem_localizacao(tags: dict[str, str]) -> bool:
    return any("location" in k.lower() or "iso6709" in k.lower() or k.lower().startswith("gps") for k in tags)


def tags_sensiveis(tags: dict[str, str]) -> dict[str, str]:
    """Tags que não são só estrutura do arquivo (data de gravação, aparelho, localização...)."""
    return {k: v for k, v in tags.items() if k.lower() not in TAGS_ESTRUTURAIS_VIDEO}


def _falha_video(arquivo, motivo: str):
    if settings.EXIGIR_LIMPEZA_VIDEO:
        logger.error("Vídeo rejeitado: limpeza de metadados falhou (%s).", motivo)
        raise ValidationError(MSG_VIDEO_INDISPONIVEL)
    logger.warning("Vídeo aceito SEM limpeza de metadados (%s). Em produção use EXIGIR_LIMPEZA_VIDEO=True.", motivo)
    arquivo.seek(0)
    return arquivo


def limpar_video(arquivo):
    """Vídeo já validado (core.arquivos.validar_video) → mesmo contêiner, sem metadados."""
    if not _ffmpeg_disponivel():
        return _falha_video(arquivo, "ffmpeg/ffprobe não encontrados")
    ext = _extensao(arquivo) or ".mp4"
    with tempfile.TemporaryDirectory(prefix="audota-video-") as pasta:
        entrada, saida = os.path.join(pasta, f"entrada{ext}"), os.path.join(pasta, f"saida{ext}")
        arquivo.seek(0)
        with open(entrada, "wb") as fh:
            for pedaco in arquivo.chunks() if hasattr(arquivo, "chunks") else [arquivo.read()]:
                fh.write(pedaco)
        arquivo.seek(0)
        comando = [
            "ffmpeg", "-v", "error", "-y", "-i", entrada,
            # Só vídeo e áudio: trilhas de dados/legenda (ex.: a trilha "mebx" do iPhone) podem levar GPS.
            "-map", "0:v", "-map", "0:a?", "-c", "copy",
            "-map_metadata", "-1", "-map_metadata:s:v", "-1", "-map_metadata:s:a", "-1", "-map_chapters", "-1",
            "-fflags", "+bitexact", "-flags:v", "+bitexact", "-flags:a", "+bitexact",
            saida,
        ]
        try:
            subprocess.run(comando, capture_output=True, timeout=TEMPO_MAXIMO_FFMPEG, check=True)
            tags = tags_do_video(saida)
        except (subprocess.SubprocessError, OSError, ValueError) as exc:
            detalhe = getattr(exc, "stderr", b"") or b""
            return _falha_video(arquivo, f"ffmpeg falhou: {detalhe[-300:]!r}" if detalhe else str(exc))
        if tem_localizacao(tags):
            # Nunca aceitamos vídeo com localização, nem em desenvolvimento.
            logger.error("Vídeo rejeitado: tag de localização continuou após a limpeza (%s).", sorted(tags))
            raise ValidationError("Não conseguimos remover a localização gravada neste vídeo. "
                                  "Envie outro vídeo ou fotos.")
        with open(saida, "rb") as fh:
            return ContentFile(fh.read(), name=f"video{ext}")
