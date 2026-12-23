"""
Configurações do backend do Audota.

Tudo que muda entre ambientes (segredos, banco, limites) vem de variáveis de ambiente,
lidas do arquivo backend/.env (ignorado pelo git). Veja backend/.env.example.
"""
import os
from pathlib import Path

import dj_database_url
from dotenv import load_dotenv

BASE_DIR = Path(__file__).resolve().parent.parent
load_dotenv(BASE_DIR / ".env")


def env_bool(nome: str, padrao: bool = False) -> bool:
    return os.getenv(nome, str(padrao)).strip().lower() in {"1", "true", "sim", "yes", "on"}


def env_lista(nome: str, padrao: str = "") -> list[str]:
    return [x.strip() for x in os.getenv(nome, padrao).split(",") if x.strip()]


DEBUG = env_bool("DEBUG", False)

# Sem SECRET_KEY no .env só aceitamos subir em modo DEBUG (desenvolvimento).
SECRET_KEY = os.getenv("SECRET_KEY") or ("dev-inseguro-nao-use-em-producao" if DEBUG else "")
if not SECRET_KEY:
    raise RuntimeError("Defina SECRET_KEY no backend/.env (obrigatório com DEBUG=False).")

ALLOWED_HOSTS = env_lista("ALLOWED_HOSTS", "localhost,127.0.0.1")
CSRF_TRUSTED_ORIGINS = env_lista("CSRF_TRUSTED_ORIGINS", "http://localhost:5173,http://127.0.0.1:5173")

# URL do frontend: usada nos links dos e-mails (confirmação, redefinição de senha).
FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")

INSTALLED_APPS = [
    "django.contrib.admin",
    "django.contrib.auth",
    "django.contrib.contenttypes",
    "django.contrib.sessions",
    "django.contrib.messages",
    "django.contrib.staticfiles",
    "rest_framework",
    # apps do Audota (um por domínio)
    "core",
    "municipios",
    "instituicoes",
    "contas",
    "caes",
    "adocoes",
    "acompanhamentos",
    "denuncias",
]

MIDDLEWARE = [
    "django.middleware.security.SecurityMiddleware",
    "django.contrib.sessions.middleware.SessionMiddleware",
    "django.middleware.common.CommonMiddleware",
    "django.middleware.csrf.CsrfViewMiddleware",
    "django.contrib.auth.middleware.AuthenticationMiddleware",
    "django.contrib.messages.middleware.MessageMiddleware",
    "django.middleware.clickjacking.XFrameOptionsMiddleware",
]

ROOT_URLCONF = "config.urls"

TEMPLATES = [
    {
        "BACKEND": "django.template.backends.django.DjangoTemplates",
        "DIRS": [],
        "APP_DIRS": True,
        "OPTIONS": {
            "context_processors": [
                "django.template.context_processors.request",
                "django.contrib.auth.context_processors.auth",
                "django.contrib.messages.context_processors.messages",
            ],
        },
    },
]

WSGI_APPLICATION = "config.wsgi.application"

# Banco: PostgreSQL pelo docker-compose. DATABASE_URL=sqlite:///db.sqlite3 também funciona.
DATABASES = {
    "default": dj_database_url.parse(
        os.getenv("DATABASE_URL", "postgres://audota:audota@localhost:5432/audota"),
        conn_max_age=60,
    )
}

AUTH_USER_MODEL = "contas.Usuario"

AUTH_PASSWORD_VALIDATORS = [
    {"NAME": "django.contrib.auth.password_validation.UserAttributeSimilarityValidator"},
    {"NAME": "django.contrib.auth.password_validation.MinimumLengthValidator", "OPTIONS": {"min_length": 8}},
    {"NAME": "django.contrib.auth.password_validation.CommonPasswordValidator"},
    {"NAME": "django.contrib.auth.password_validation.NumericPasswordValidator"},
]

LANGUAGE_CODE = "pt-br"
TIME_ZONE = "America/Sao_Paulo"
USE_I18N = True
USE_TZ = True

STATIC_URL = "/static/"
STATIC_ROOT = BASE_DIR / "staticfiles"

# --- Arquivos enviados -------------------------------------------------------
# Dois armazenamentos (veja docs/01-decisoes.md, T07):
#  - "default" (PÚBLICO): fotos dos cães. Servido em /media/.
#  - "privado": fotos de denúncia e de acompanhamento pós-adoção. NUNCA tem URL pública;
#    só sai pelos endpoints da API que conferem a permissão de quem pede.
# Para trocar por S3 ou similar, basta trocar o BACKEND de cada um (django-storages).
MEDIA_URL = "/media/"
MEDIA_ROOT = Path(os.getenv("MEDIA_ROOT", BASE_DIR / "media"))
MEDIA_PRIVADO_ROOT = Path(os.getenv("MEDIA_PRIVADO_ROOT", BASE_DIR / "media_privado"))

STORAGES = {
    "default": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        "OPTIONS": {"location": MEDIA_ROOT, "base_url": MEDIA_URL},
    },
    "privado": {
        "BACKEND": "django.core.files.storage.FileSystemStorage",
        # base_url inexistente de propósito: ninguém deve montar URL direta para estes arquivos.
        "OPTIONS": {"location": MEDIA_PRIVADO_ROOT, "base_url": "/nao-publico/"},
    },
    "staticfiles": {"BACKEND": "django.contrib.staticfiles.storage.StaticFilesStorage"},
}

# Limites de upload (docs/PENDENCIAS.md, P01 e P02). Em megabytes.
AUDOTA_UPLOAD_MAX_IMAGEM_MB = int(os.getenv("AUDOTA_UPLOAD_MAX_IMAGEM_MB", "10"))
AUDOTA_UPLOAD_MAX_VIDEO_MB = int(os.getenv("AUDOTA_UPLOAD_MAX_VIDEO_MB", "50"))
# Vídeos: sem ffmpeg ou com falha na remoção de metadados, True REJEITA o envio (produção) e False
# aceita o original com aviso no log (desenvolvimento). Padrão: True fora do modo DEBUG.
EXIGIR_LIMPEZA_VIDEO = env_bool("EXIGIR_LIMPEZA_VIDEO", not DEBUG)
# Arquivos acima disto vão para disco temporário em vez de memória durante o upload.
FILE_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024
# Teto do corpo da requisição sem contar arquivos (formulários comuns).
DATA_UPLOAD_MAX_MEMORY_SIZE = 5 * 1024 * 1024

# Acompanhamento pós-adoção (docs/05-fluxos.md). Em dias.
AUDOTA_ACOMPANHAMENTO_ANTECEDENCIA_DIAS = int(os.getenv("AUDOTA_ACOMPANHAMENTO_ANTECEDENCIA_DIAS", "7"))
AUDOTA_ACOMPANHAMENTO_TOLERANCIA_DIAS = int(os.getenv("AUDOTA_ACOMPANHAMENTO_TOLERANCIA_DIAS", "7"))

# Validade do link de confirmação de e-mail, em dias.
AUDOTA_CONFIRMACAO_EMAIL_DIAS = int(os.getenv("AUDOTA_CONFIRMACAO_EMAIL_DIAS", "3"))

# --- E-mail ------------------------------------------------------------------
# Desenvolvimento: os e-mails aparecem no terminal do runserver.
EMAIL_BACKEND = os.getenv("EMAIL_BACKEND", "django.core.mail.backends.console.EmailBackend")
DEFAULT_FROM_EMAIL = os.getenv("DEFAULT_FROM_EMAIL", "Audota <nao-responda@audota.local>")
EMAIL_HOST = os.getenv("EMAIL_HOST", "localhost")
EMAIL_PORT = int(os.getenv("EMAIL_PORT", "25"))
EMAIL_HOST_USER = os.getenv("EMAIL_HOST_USER", "")
EMAIL_HOST_PASSWORD = os.getenv("EMAIL_HOST_PASSWORD", "")
EMAIL_USE_TLS = env_bool("EMAIL_USE_TLS", False)

# --- Sessão e segurança --------------------------------------------------------
# Sessão do Django em cookie HttpOnly (JavaScript não lê). O CSRF usa o cookie "csrftoken",
# que o front lê e devolve no cabeçalho X-CSRFToken (por isso CSRF_COOKIE_HTTPONLY=False).
SESSION_COOKIE_HTTPONLY = True
SESSION_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_AGE = 60 * 60 * 24 * 14  # 14 dias
CSRF_COOKIE_HTTPONLY = False
CSRF_COOKIE_SAMESITE = "Lax"
SESSION_COOKIE_SECURE = not DEBUG
CSRF_COOKIE_SECURE = not DEBUG
SECURE_CONTENT_TYPE_NOSNIFF = True
X_FRAME_OPTIONS = "DENY"
if not DEBUG:
    SECURE_PROXY_SSL_HEADER = ("HTTP_X_FORWARDED_PROTO", "https")

# --- Django REST Framework ---------------------------------------------------
REST_FRAMEWORK = {
    "DEFAULT_AUTHENTICATION_CLASSES": ["rest_framework.authentication.SessionAuthentication"],
    # Padrão fechado: cada view declara explicitamente quem pode acessá-la.
    "DEFAULT_PERMISSION_CLASSES": ["rest_framework.permissions.IsAuthenticated"],
    "DEFAULT_RENDERER_CLASSES": ["rest_framework.renderers.JSONRenderer"]
    + (["rest_framework.renderers.BrowsableAPIRenderer"] if DEBUG else []),
    "DEFAULT_THROTTLE_RATES": {
        "login": os.getenv("THROTTLE_LOGIN", "10/min"),
        "cadastro": os.getenv("THROTTLE_CADASTRO", "20/hour"),
        "email": os.getenv("THROTTLE_EMAIL", "10/hour"),
        # Denúncia exige login, mas limitamos o volume para frear abuso (ex.: conta usada para spam).
        "denuncia": os.getenv("THROTTLE_DENUNCIA", "10/hour"),
    },
    "UNAUTHENTICATED_USER": "django.contrib.auth.models.AnonymousUser",
}

DEFAULT_AUTO_FIELD = "django.db.models.BigAutoField"

# Senha usada pelo comando seed_dev para os usuários de teste (só desenvolvimento).
SEED_SENHA_PADRAO = os.getenv("SEED_SENHA_PADRAO", "audota-dev-123")

LOGGING = {
    "version": 1,
    "disable_existing_loggers": False,
    "handlers": {"console": {"class": "logging.StreamHandler"}},
    "loggers": {"audota": {"handlers": ["console"], "level": os.getenv("LOG_LEVEL", "INFO")}},
}

# Nos testes, os arquivos enviados vão para uma pasta temporária (não suja media/ de desenvolvimento).
import sys  # noqa: E402
import tempfile  # noqa: E402

if len(sys.argv) > 1 and sys.argv[1] == "test":
    _tmp = Path(tempfile.mkdtemp(prefix="audota-testes-"))
    MEDIA_ROOT, MEDIA_PRIVADO_ROOT = _tmp / "media", _tmp / "privado"
    STORAGES["default"]["OPTIONS"]["location"] = MEDIA_ROOT
    STORAGES["privado"]["OPTIONS"]["location"] = MEDIA_PRIVADO_ROOT
    # Limites de tentativa altos para os testes não esbarrarem no throttling.
    REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"] = {k: "1000/min" for k in REST_FRAMEWORK["DEFAULT_THROTTLE_RATES"]}
    PASSWORD_HASHERS = ["django.contrib.auth.hashers.MD5PasswordHasher"]  # testes mais rápidos
