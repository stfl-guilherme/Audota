# 07 · Como rodar tudo do zero

Pré-requisitos: **Python 3.12+**, **Node 20+** (npm), **Docker** com Compose e **ffmpeg** (traz o `ffprobe`; usado para tirar a localização dos vídeos enviados — no Ubuntu/Debian: `apt install ffmpeg`). Nada é instalado globalmente: o Python vive num `venv` dentro de `backend/` e o Node usa o `node_modules` do projeto.

## 1. Banco de dados (PostgreSQL no Docker)

```bash
cp .env.example .env              # na raiz: usado pelo docker-compose
docker compose up -d db           # PostgreSQL 16 na porta 5432
docker compose ps                 # deve mostrar "healthy"
```

> Sem Docker? Em `backend/.env`, troque `DATABASE_URL` por `sqlite:///db.sqlite3`. O código é o mesmo.

## 2. Backend (Django)

```bash
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt
cp .env.example .env              # ajuste se quiser; os padrões funcionam
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_dev          # municípios, ONG, cães, usuários de teste
.venv/bin/python manage.py runserver 8000
```

- API: <http://localhost:8000/api/>
- Admin: <http://localhost:8000/admin/>
- E-mails (confirmação, lembretes) aparecem **no terminal** do `runserver` (backend de console).
- **Fotos e vídeos** perdem os metadados (EXIF/GPS, tags de localização) no upload (`core/midia.py`). Fotos usam o Pillow (já no `requirements.txt`); vídeos usam o **ffmpeg/ffprobe** do sistema. Em desenvolvimento (`EXIGIR_LIMPEZA_VIDEO=False` no `backend/.env`), sem ffmpeg o vídeo é aceito com aviso no log. **HEIC/HEIF não é aceito** (mensagem pede JPG), por isso o `pillow-heif` **não** é dependência.
- Arquivos enviados antes dessa limpeza: `.venv/bin/python manage.py limpar_metadados_midia --dry-run` (lista) e depois sem `--dry-run` (limpa).

### Usuários de teste (criados pelo `seed_dev`)

A senha de todos é o valor de `SEED_SENHA_PADRAO` no `backend/.env` (padrão do `.env.example`: `audota-dev-123`).

| E-mail | Papel | Observação |
|---|---|---|
| `admin@audota.local` | Equipe (superusuário) | Django Admin |
| `ong@audota.local` | Instituição | Membro da ONG de exemplo |
| `ong2@audota.local` | Instituição | Segundo membro (mesma permissão) |
| `fiscal@audota.local` | Fiscal | São João do Polêsine |
| `cidadao@audota.local` | Cidadão verificado | Tem a adoção do Bisteca (marco do 1º mês atrasado), um pedido aberto e uma denúncia |
| `cidadao2@audota.local` | Cidadão verificado | Sem dados; serve para testar isolamento |

`seed_dev` é idempotente: rodar de novo não duplica. Para recomeçar do zero: `manage.py flush` e depois `seed_dev`.

### Testes

```bash
cd backend
.venv/bin/python manage.py test          # usa o banco do DATABASE_URL (cria um banco de teste)
```

### Lembretes de acompanhamento

```bash
.venv/bin/python manage.py enviar_lembretes_acompanhamento
```
Em produção, agendar 1× por dia (cron ou agendador do provedor).

## 3. Frontend (React + Vite)

```bash
# na raiz do repositório
npm install
# o mesmo .env da raiz (passo 1) já traz VITE_DATA_SOURCE=api e VITE_API_PROXY
npm run dev                       # http://localhost:5173
```

- `VITE_DATA_SOURCE=local` (padrão quando a variável não existe): protótipo com localStorage e login de demonstração. Para voltar a ele, apague a linha do `.env` ou rode `VITE_DATA_SOURCE=local npm run dev`.
- `VITE_DATA_SOURCE=api`: sistema real. O Vite faz **proxy** de `/api`, `/admin`, `/static` e `/media` para `http://localhost:8000` (mude com `VITE_API_PROXY`).

Outros comandos: `npm run build` (gera `dist/`), `npm run lint`. No backend: `.venv/bin/ruff check .` (configuração em `backend/ruff.toml`; instale com `.venv/bin/pip install -r requirements-dev.txt`).

## 4. Produção (orientação — nada disso foi feito)

1. **Mesma origem**: um proxy reverso (Nginx, Caddy) serve o `dist/` do frontend em `/` e encaminha `/api/`, `/admin/` e `/static/` para o Django (gunicorn). Assim o cookie de sessão e o CSRF funcionam sem CORS.
2. `/media/` serve apenas o armazenamento **público** (fotos dos cães). A pasta privada (`MEDIA_PRIVADO_ROOT`) **não** pode ser exposta.
3. `DEBUG=False`, `SECRET_KEY` forte, `ALLOWED_HOSTS` e `CSRF_TRUSTED_ORIGINS` com o domínio, HTTPS obrigatório (`SESSION_COOKIE_SECURE`/`CSRF_COOKIE_SECURE` ficam `True` automaticamente quando `DEBUG=False`).
4. Limite de corpo de requisição no proxy ≥ maior upload (ex.: `client_max_body_size 60m;` no Nginx).
5. `python manage.py collectstatic` para o Admin.
6. E-mail real: configurar `EMAIL_BACKEND=django.core.mail.backends.smtp.EmailBackend` e as variáveis `EMAIL_*`.
7. Cron diário do `enviar_lembretes_acompanhamento`.
9. **ffmpeg** instalado no servidor (ou na imagem Docker) e `EXIGIR_LIMPEZA_VIDEO=True` (padrão quando `DEBUG=False`): sem ffmpeg, todo vídeo de acompanhamento é recusado. Depois do deploy, rode uma vez `manage.py limpar_metadados_midia` para os arquivos antigos.
8. Para S3 ou similar: instalar `django-storages` e trocar as classes em `STORAGES` (público e privado, este com URLs não públicas).
