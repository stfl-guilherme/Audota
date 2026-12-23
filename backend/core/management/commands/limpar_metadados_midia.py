"""
Remove metadados (EXIF/GPS, XMP, tags de localização de vídeo) dos arquivos JÁ salvos, enviados
antes da limpeza automática no upload (core/midia.py).

    manage.py limpar_metadados_midia --dry-run   # só lista o que seria limpo
    manage.py limpar_metadados_midia             # limpa de verdade

Cada arquivo com metadados é regravado com um nome aleatório novo; o registro passa a apontar para
o arquivo limpo e o arquivo antigo (com metadados) é removido do armazenamento.
"""
import os
import tempfile

from django.core.exceptions import ValidationError
from django.core.files.base import ContentFile
from django.core.management.base import BaseCommand

from acompanhamentos.models import MidiaAcompanhamento
from caes.models import FotoCao
from core import midia
from denuncias.models import FotoDenuncia


class Command(BaseCommand):
    help = "Remove metadados de localização das fotos e vídeos já salvos (use --dry-run para só listar)."

    def add_arguments(self, parser):
        parser.add_argument("--dry-run", action="store_true", help="Só mostra o que seria limpo, sem alterar nada.")

    def handle(self, *args, dry_run=False, **opts):
        fontes = [
            ("caes", FotoCao.objects.all(), lambda _o: "imagem"),
            ("denuncias", FotoDenuncia.objects.all(), lambda _o: "imagem"),
            ("acompanhamentos", MidiaAcompanhamento.objects.all(), lambda o: o.tipo),
        ]
        total = {"analisados": 0, "com_metadados": 0, "limpos": 0, "ja_limpos": 0, "ausentes": 0, "falhas": 0}
        for nome, qs, tipo_de in fontes:
            for obj in qs.iterator():
                total["analisados"] += 1
                resultado = self._processar(obj, tipo_de(obj), dry_run)
                total[resultado] += 1
                if resultado == "limpos":
                    total["com_metadados"] += 1
                self.stdout.write(f"  [{nome}] #{obj.pk} {obj.arquivo.name}: {self._ultimo}")
        prefixo = "SIMULAÇÃO (--dry-run): nada foi alterado. " if dry_run else ""
        self.stdout.write(self.style.SUCCESS(
            f"{prefixo}Analisados: {total['analisados']} · com metadados: {total['com_metadados']} · "
            f"{'seriam limpos' if dry_run else 'limpos'}: {total['limpos']} · já limpos: {total['ja_limpos']} · "
            f"arquivo ausente: {total['ausentes']} · falhas: {total['falhas']}"
        ))

    def _processar(self, obj, tipo, dry_run) -> str:
        campo = obj.arquivo
        if not campo.name or not campo.storage.exists(campo.name):
            self._ultimo = "arquivo ausente no armazenamento"
            return "ausentes"
        with campo.storage.open(campo.name, "rb") as fh:
            original = ContentFile(fh.read(), name=os.path.basename(campo.name))
        try:
            achados = self._metadados(original, tipo)
        except Exception as exc:  # arquivo corrompido etc.: registra e segue para o próximo
            self._ultimo = f"FALHA ao ler ({exc})"
            return "falhas"
        if not achados:
            self._ultimo = "sem metadados"
            return "ja_limpos"
        if dry_run:
            self._ultimo = f"seria limpo ({', '.join(achados)})"
            return "limpos"
        try:
            limpo = midia.limpar(original, tipo)
        except ValidationError as exc:
            self._ultimo = f"FALHA na limpeza ({'; '.join(exc.messages)})"
            return "falhas"
        if limpo is original:  # vídeo sem ffmpeg com EXIGIR_LIMPEZA_VIDEO=False: nada mudou
            self._ultimo = "FALHA: ffmpeg indisponível, arquivo mantido"
            return "falhas"
        antigo = campo.name
        campo.save(limpo.name, limpo, save=False)  # upload_to gera um nome aleatório novo
        campos = ["arquivo"]
        if hasattr(obj, "tamanho_bytes"):
            obj.tamanho_bytes = limpo.size
            campos.append("tamanho_bytes")
        obj.save(update_fields=campos)
        campo.storage.delete(antigo)
        self._ultimo = f"limpo ({', '.join(achados)}) -> {campo.name}"
        return "limpos"

    def _metadados(self, arquivo, tipo) -> list[str]:
        if tipo == "imagem":
            return midia.metadados_da_imagem(arquivo)
        with tempfile.NamedTemporaryFile(suffix=os.path.splitext(arquivo.name)[1]) as tmp:
            tmp.write(arquivo.read())
            tmp.flush()
            arquivo.seek(0)
            return sorted(midia.tags_sensiveis(midia.tags_do_video(tmp.name)))
