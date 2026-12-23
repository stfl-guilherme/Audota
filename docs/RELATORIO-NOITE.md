# Relatório da noite — Audota: do protótipo ao sistema real

Data: 22/12/2026. Trabalho feito sem interação, seguindo o briefing. **Nenhum commit, push ou deploy foi feito**: tudo está como alterações locais (`git status`), prontas para você revisar.

## Resumo

| Fase | Situação | Detalhes |
|---|---|---|
| 1. Documentação | ✅ | `docs/00-visao.md` a `docs/07-setup.md`, `PENDENCIAS.md`, `PROGRESSO.md` |
| 2. Backend base, Admin e seed | ✅ | Django 5.2 + DRF + PostgreSQL (docker-compose), 8 apps, `seed_dev` |
| 3. Contas | ✅ | Cadastro com CPF, confirmação de e-mail, login por sessão + CSRF, recuperação de senha, consentimentos versionados |
| 4. Cães | ✅ | Vitrine e ficha públicas (sem dados internos), CRUD da ONG, fotos, linha do tempo automática |
| 5. Frontend modo api | ✅ | `src/data/http.ts`, login real, cadastro, formulário de cão com fotos |
| 6. Adoção | ✅ | Pedido → análise → aprovado/recusado → conclusão com aceite do termo |
| 7. Acompanhamento | ✅ | 3 marcos automáticos, envio de fotos/vídeos, painel da ONG, alertas, comando de lembretes |
| 8. Denúncias | ✅ | Identificada, com login, foto e localização; identidade só para o fiscal, com log de acesso |
| 9. Termos e Privacidade | ✅ (rascunho) | Páginas com versão; precisam de revisão jurídica |
| 10. Revisão final | ✅ | Testes, build, lint e este relatório |

**Verificação final:**
- `backend: manage.py test` → **85 testes, todos OK**.
- `ruff check .` → limpo.
- `makemigrations --check` → sem migrações pendentes.
- `npm run build` → OK nos modos `local` e `api`.
- `npm run lint` → 0 erros e 2 avisos que já existiam antes.

**Atenção:** não consegui testar **clicando** nas telas, porque a extensão de navegador não estava conectada. As telas foram validadas pelo TypeScript, pelo build e por chamadas reais à API através do proxy do Vite (login, pedidos, acompanhamentos, denúncia com foto, log do fiscal). Antes de mostrar ao cliente, faça um passeio pelas telas (PENDENCIAS P33).

## Como rodar do zero

Detalhes em `docs/07-setup.md`. Resumo:

```bash
# 1. Banco
cp .env.example .env
docker compose up -d db

# 2. Backend
cd backend
python3 -m venv .venv
.venv/bin/pip install -r requirements.txt -r requirements-dev.txt
cp .env.example .env
.venv/bin/python manage.py migrate
.venv/bin/python manage.py seed_dev
.venv/bin/python manage.py runserver 8000

# 3. Frontend (outro terminal, na raiz)
npm install
npm run dev          # http://localhost:5173 — modo api (o .env da raiz liga)
```

Sem `VITE_DATA_SOURCE=api`, o site volta a ser o protótipo original (modo `local`, login de demonstração).

### Usuários de teste (senha de todos: `audota-dev-123`)

| E-mail | Papel | Para testar |
|---|---|---|
| `admin@audota.local` | Equipe (Django Admin em `/admin/`) | Cadastros, municípios ativos, log de acesso a denunciantes |
| `ong@audota.local` | Instituição (ONG Patas do Polêsine — fictícia) | Painel, cães, pedidos, acompanhamento |
| `ong2@audota.local` | Instituição (mesma ONG) | Vários membros com a mesma permissão |
| `fiscal@audota.local` | Fiscal de São João do Polêsine | Denúncias |
| `cidadao@audota.local` | Cidadã Maria da Silva (adotou a Bisteca há 45 dias) | Acompanhamento atrasado, pedido da Paçoca |
| `cidadao2@audota.local` | Cidadão João Pereira | Novo pedido, nova denúncia |

Os e-mails (confirmação, lembretes, avisos) aparecem **no terminal do Django** (backend de console).

## Roteiros de teste por fluxo

**Visitante:** abrir `/`, vitrine (só São João do Polêsine no filtro) e ficha de um cão. A aba "Origem" aparece bloqueada. Em `http://localhost:8000/api/caes/` não aparece nenhum campo `interno`.

**Cadastro de cidadão:**
1. "Entrar" → "Criar conta" → preencher. O CPF é validado pelos dígitos.
2. Pegar o link de confirmação no terminal do Django e abrir no navegador.
3. Entrar. Antes de confirmar, o login avisa e oferece reenviar o e-mail.

**ONG cadastra cão:**
1. Entrar com `ong@` → "+ Cadastrar cão" → preencher, com vacinas e fotos → salvar.
2. Editar e ver na ficha a linha do tempo, que registra sozinha vacina nova, vermífugo, castração e situação.

**Adoção:**
1. Com `cidadao2@`, abrir um cão disponível → "Quero adotar" → responder e aceitar o termo e a privacidade → recebe o protocolo `ADO-…`.
2. Com `ong@`, ir em "Pedidos" → ver contato com CPF mascarado → "Conversar" → "Aprovar".
3. De volta com `cidadao2@`: "Minha conta" → "Confirmar adoção" → aceitar o termo. O cão vira adotado e aparecem os 3 marcos.

**Acompanhamento:**
1. Com `ong@`, o painel mostra o alerta urgente da Bisteca (1º mês atrasado). Em "Acompanhamento" aparecem os filtros.
2. Com `cidadao@`, "Minha conta" → "Enviar fotos" no 1º mês.
3. Rodar `.venv/bin/python manage.py enviar_lembretes_acompanhamento` e ver os e-mails no terminal. Rodar de novo não repete.

**Denúncia:**
1. Deslogado, "Denunciar" pede login.
2. Com `cidadao@`: preencher, "Usar minha localização" (ou digitar), anexar foto → protocolo `DEN-…`. Em "Minhas denúncias" aparece o andamento.
3. Com `fiscal@`: "Denúncias" → "Abrir caso" mostra quem denunciou, com CPF completo e o aviso de acesso registrado. Mudar o status com uma nota; o cidadão recebe e-mail.
4. Com `admin@`, no `/admin/`: "Acessos aos dados do denunciante (auditoria)" lista quem viu e quando.
5. Com `ong@`, `/api/denuncias/` responde 403.

## Testes de permissão obrigatórios (onde estão)

| Exigência | Teste |
|---|---|
| Visitante não vê dados internos | `caes/tests.py::test_visitante_nao_ve_dados_internos_na_lista_nem_na_ficha`, `denuncias/tests.py::test_visitante_nao_ve` |
| ONG não vê identidade do denunciante | `denuncias/tests.py::test_ong_nao_ve_denuncia_nem_denunciante` |
| Cidadão não vê pedido/denúncia de outro | `adocoes/tests.py::test_cidadao_nao_ve_pedido_de_outro`, `denuncias/tests.py::test_outro_cidadao_nao_ve_denuncia_alheia` |
| Fiscal vê e o acesso é registrado | `denuncias/tests.py::test_fiscal_ve_identidade_e_acesso_fica_registrado` (e o de outro município não vê) |

## Decisões que tomei sozinho (e por quê)

Lista completa em `docs/01-decisoes.md` (T01–T26) e `docs/PENDENCIAS.md`. As principais:

- **Quem conclui a adoção é o adotante**, aceitando o termo na retirada (P10). O aceite fica como prova em nome de quem assume o compromisso.
- **Ao aprovar um pedido, os outros pedidos do mesmo cão são recusados** automaticamente, com motivo (P11).
- **A situação do marco de acompanhamento é calculada pelas datas**, não gravada. Assim o "atrasado" não depende de um robô rodando; o comando diário só envia e-mails.
- **Consentimentos versionados:** o backend recusa aceite de versão desatualizada. Cada `Consentimento` guarda documento, versão, contexto, IP e data.
- **A lista de denúncias nunca traz o denunciante;** só o detalhe, para o fiscal, e cada abertura gera um registro de auditoria. No Admin, o campo do denunciante fica oculto (P15).
- **Status "arquivada"** para denúncia improcedente (P17). O fiscal pode mudar o status livremente, sempre com nota e histórico (P16).
- **Arquivos privados** (fotos de denúncia e de acompanhamento) ficam em outra pasta e só saem por rotas da API que conferem permissão. `/media/` serve só as fotos públicas dos cães.
- **Limites contra abuso** (P26): até 5 fotos e 10 denúncias por hora por conta; até 10 arquivos por envio de acompanhamento; login limitado a 10 tentativas por minuto.
- **Modo local preservado:** o protótipo continua idêntico sem `.env`. As telas novas mostram "disponível apenas no sistema real".
- **Home no modo api:** "adoções no último ano" é contado pela vitrine pública, porque os relatórios ficaram restritos à ONG e ao fiscal.
- **`backend/ruff.toml`** criado com regras explícitas. Havia uma configuração global de ruff na máquina que marcava 139 falsos positivos típicos do Django (RUF012).

## Riscos e dúvidas

Tudo detalhado em `docs/PENDENCIAS.md`. Destaques:

1. **Textos legais são rascunhos** (P25): precisam de revisão jurídica antes do piloto, assim como os prazos de retenção em `docs/06-lgpd.md`.
2. **Teste visual não feito** (P33).
3. **Fotos não têm metadados EXIF/GPS removidos** (P21): uma foto de acompanhamento pode carregar a localização da casa do adotante. Ela é privada, mas convém limpar.
4. **Produção não configurada** (P30): HTTPS, SMTP, backup, cron do lembrete, servidor para `/media/` e mesma origem (orientação em `docs/07-setup.md` §4).
5. **Banco de desenvolvimento** tem uma denúncia de teste minha, `DEN-2026-0002` (P34).
6. **Limites de upload** (10 MB por imagem, 50 MB por vídeo) e janelas do acompanhamento (7 dias antes e depois) estão em `backend/.env`, aguardando confirmação (P01–P04).

## Arquivos criados

**Raiz:** `.env.example`, `docker-compose.yml`, `src/vite-env.d.ts`. `.env` também foi criado, mas é ignorado pelo git.

**Documentação (`docs/`):** `00-visao.md`, `01-decisoes.md`, `02-requisitos.md`, `03-modelo-dados.md`, `04-api.md`, `05-fluxos.md`, `06-lgpd.md`, `07-setup.md`, `PENDENCIAS.md`, `PROGRESSO.md`, `RELATORIO-NOITE.md`.

**Backend (`backend/`):**
- Raiz: `manage.py`, `requirements.txt`, `requirements-dev.txt`, `ruff.toml`, `.env.example`. Também `.env` e `.venv/`, ambos ignorados.
- `config/`: `__init__.py`, `settings.py`, `urls.py`, `wsgi.py`, `asgi.py`.
- `core/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `arquivos.py`, `emails.py`, `fabricas.py`, `protocolos.py`, `utils.py`, `views.py`, `tests.py`, `management/commands/seed_dev.py`, `migrations/0001_initial.py`.
- `municipios/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `views.py`, `migrations/0001_initial.py`.
- `instituicoes/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `views.py`, `migrations/0001_initial.py`.
- `contas/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `cpf.py`, `documentos.py`, `permissoes.py`, `serializers.py`, `tokens.py`, `urls.py`, `views.py`, `tests.py`, `migrations/0001_initial.py`.
- `caes/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `serializers.py`, `servicos.py`, `urls.py`, `views.py`, `tests.py`, `migrations/0001_initial.py`, `0002_initial.py`.
- `adocoes/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `serializers.py`, `servicos.py`, `urls.py`, `views.py`, `tests.py`, `migrations/0001_initial.py`, `0002_initial.py`.
- `acompanhamentos/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `servicos.py`, `urls.py`, `views.py`, `tests.py`, `management/commands/enviar_lembretes_acompanhamento.py`, `migrations/0001_initial.py`, `0002_initial.py`.
- `denuncias/`: `__init__.py`, `apps.py`, `models.py`, `admin.py`, `servicos.py`, `urls.py`, `views.py`, `tests.py`, `migrations/0001_initial.py`.
- Todos os pacotes têm `__init__.py` também em `migrations/` e `management/`.

**Frontend (`src/`):**
- `data/http.ts`.
- `lib/cpf.ts`, `lib/documentos.ts`.
- `components/formulario.tsx`.
- `pages/QueroAdotarApi.tsx`, `pages/DenunciaApi.tsx`, `pages/Documentos.tsx`.
- `pages/conta/Cadastro.tsx`, `pages/conta/MinhaConta.tsx`, `pages/conta/MeusAcompanhamentos.tsx`.
- `pages/instituicao/CaoForm.tsx`, `pages/instituicao/Acompanhamentos.tsx`.
- `pages/fiscal/DenunciaDetalhe.tsx`.

## Arquivos modificados (do protótipo; nenhum apagado)

- Raiz: `.gitignore`, `vite.config.ts`.
- `src/`: `App.tsx`, `auth/sessao.tsx`, `components/Layout.tsx`.
- `src/data/`: `index.ts`, `local.ts`, `repositories.ts`.
- `src/domain/types.ts`, `src/lib/rotulos.ts`, `src/lib/useDados.ts`.
- `src/pages/`: `Entrar.tsx`, `Ficha.tsx`, `Home.tsx`, `QueroAdotar.tsx`, `Vitrine.tsx`, `Denuncia.tsx`.
- `src/pages/fiscal/Denuncias.tsx`, `src/pages/instituicao/Painel.tsx`, `src/pages/instituicao/Pedidos.tsx`.

`npm install` foi rodado (cria `node_modules/`, já ignorado).

## Próximos passos sugeridos

1. Passear pelas telas no modo api com os usuários acima e anotar ajustes visuais.
2. Revisar `docs/PENDENCIAS.md` com o cliente (principalmente P10–P26).
3. Revisão jurídica dos textos (P25) e da LGPD (`06-lgpd.md`).
4. Fazer commits por fase. Sugestão: primeiro `docs/`, depois `backend/`, depois o frontend.
