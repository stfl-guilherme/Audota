# Progresso

## Fase 1 — Documentação ✅

**Feito:** `docs/00-visao.md` a `docs/07-setup.md`, `docs/PENDENCIAS.md`. Relidos em conjunto; uma inconsistência corrigida (RF17: cancelamento só de pedido aberto, como no diagrama de estados).

**Como conferir:** ler os arquivos na ordem; os diagramas `mermaid` aparecem renderizados no GitHub ou no VS Code (extensão Markdown Preview Mermaid).

**Falta:** validação do cliente das dúvidas em `PENDENCIAS.md`; revisão jurídica do `06-lgpd.md`.

## Fase 2 — Backend base ✅

**Feito:**
- Projeto Django `config` em `backend/` com apps `core`, `municipios`, `instituicoes`, `contas`, `caes`, `adocoes`, `acompanhamentos`, `denuncias`.
- `settings.py` lendo tudo do `backend/.env` (`.env.example` documentado); PostgreSQL 16 no `docker-compose.yml` (Docker disponível: **não** foi preciso o fallback SQLite).
- Todos os models de `docs/03-modelo-dados.md`, com constraints no banco e migrations.
- Camada de serviços com as regras de negócio (`caes/servicos.py`, `adocoes/servicos.py`, `acompanhamentos/servicos.py`, `denuncias/servicos.py`), protocolos com trava de linha (`core/protocolos.py`), validação de arquivos (`core/arquivos.py`).
- Django Admin configurado: CPF sempre mascarado, denúncia sem identidade do denunciante, consentimentos e log de auditoria somente leitura.
- `manage.py seed_dev` (idempotente).

**Como testar:** `docker compose up -d db`, depois em `backend/`: `.venv/bin/python manage.py migrate && .venv/bin/python manage.py seed_dev && .venv/bin/python manage.py test core` e abrir `/admin/` com `admin@audota.local`.

**Falta:** nada da fase.

## Fase 3 — Contas ✅

**Feito:** cadastro de cidadão (CPF com dígitos verificados, telefone, senha validada, aceite versionado de Termos e Privacidade), confirmação de e-mail por link assinado com validade, reenvio, login/logout por sessão com CSRF obrigatório (inclusive para visitantes no login/cadastro), `auth/eu` com CPF mascarado, redefinição de senha, *throttling*, classes de permissão por ator (`contas/permissoes.py`), municípios ativos e instituições públicas.

**Como testar:** `.venv/bin/python manage.py test contas`. Manual: `POST /api/auth/cadastro/` e copiar o link de confirmação que aparece no terminal do `runserver`.

**Falta:** nada da fase.

## Fase 4 — Cães ✅

**Feito:** vitrine e ficha públicas (`/api/caes/`, filtros por porte, idade, município e busca; sem dados internos), CRUD da ONG (`/api/instituicao/caes/`) restrito à própria instituição, upload de fotos com validação de tipo/tamanho e foto principal, vacinas (carteira substituída a cada envio), vermífugo, castração, situação manual só `disponivel`/`tratamento`, linha do tempo automática (cadastro, vacina nova, vermífugo, castração, mudança de situação) e eventos manuais.

**Como testar:** `.venv/bin/python manage.py test caes`. Manual: `GET http://localhost:8000/api/caes/` sem login.

**Falta:** nada da fase.

## Fase 5 — Frontend modo api ✅

**Feito:**
- `src/data/http.ts`: implementação dos repositórios contra a API (CSRF, sessão, conversão snake_case ↔ camelCase, datas puras ao meio-dia local, erros padronizados em `ErroDados`).
- `src/data/index.ts`: escolha por `VITE_DATA_SOURCE=local|api` (padrão `local`). Interfaces estendidas em `src/data/repositories.ts`; o modo local implementa tudo o que já fazia e responde "disponível apenas no sistema real" para o resto.
- Sessão real no modo api (`src/auth/sessao.tsx`): `/api/auth/eu/` ao abrir, login/logout reais; login por papel só no modo local. Papel `adotante` renomeado para `cidadao`.
- Telas novas: login real, cadastro de cidadão (máscara e validação de CPF), confirmação de e-mail, esqueci/redefinir senha, formulário de cadastro/edição de cão com upload de fotos, vacinas, vermífugo, castração e origem.
- Painel com "Cadastrar cão" ativo no modo api; ficha com aba Origem vinda da rota interna e botão "Editar ficha"; vitrine e home listando só municípios ativos.
- `vite.config.ts` com proxy de `/api`, `/admin`, `/static`, `/media`.

**Como testar:** `.env` na raiz com `VITE_DATA_SOURCE=api`, backend rodando, `npm run dev` e entrar com `ong@audota.local` (ver `docs/07-setup.md`). Sem `.env`, o protótipo local continua igual.

**Observação:** a extensão de navegador não estava disponível nesta máquina, então as telas foram validadas por `npm run build`, `npm run lint` e chamadas reais à API pelo proxy do Vite (`curl`), **não** por clique no navegador. Ver `RELATORIO-NOITE.md`.

## Fase 6 — Adoção ✅

**Feito:**
- API `/api/pedidos/` (`backend/adocoes/views.py`): criar (cidadão verificado, com aceite do Termo de Adoção e da Política de Privacidade **na versão vigente**, gravados como `Consentimento`), listar/detalhar (cidadão: só os próprios; ONG: só dos seus cães, com contato e CPF mascarado), `analisar`, `aprovar` (recusa os outros pedidos do mesmo cão), `recusar` (com motivo), `cancelar` (adotante) e `concluir` (adotante aceita o termo na retirada → cão adotado, evento na linha do tempo sem o nome do adotante, 3 marcos de acompanhamento criados).
- `/api/relatorios/adocoes/` só para ONG e fiscal (dados agregados, sem identificação).
- Erros de regra: 400 (regra violada) e 409 (transição inválida, ex.: concluir sem aprovação).
- Frontend: `QueroAdotarApi.tsx` (login real, perguntas, termo + privacidade com versão), `conta/MinhaConta.tsx` (dados com CPF mascarado, pedidos, desistir, confirmar adoção com aceite do termo), tela de pedidos da ONG com contato, motivo da recusa e filtro "Concluídos". Home calcula "adoções no último ano" pela vitrine pública no modo api.
- Testes: `backend/adocoes/tests.py` (13), incluindo "um cidadão não vê o pedido de outro" e "outra ONG não vê".

**Como testar:** como `cidadao2@audota.local`, abrir um cão disponível → "Quero adotar"; como `ong@audota.local`, aprovar em Pedidos; no mesmo Pedidos, "Concluir adoção" com a data de entrega (desde a correção D17 quem conclui é a ONG).

## Fase 7 — Acompanhamento pós-adoção ✅

**Feito:**
- Marcos (1º mês, 6º mês, 1 ano) criados na conclusão. Situação **calculada** pelas datas (aguardando → pendente 7 dias antes → atrasado 7 dias depois → entregue), sem robô para "virar" o status.
- API: `GET /api/acompanhamentos/?situacao=`, `POST /api/acompanhamentos/<id>/entregar/` (multipart, fotos e vídeos validados por extensão, tamanho e assinatura do arquivo; até 10 por envio) e `GET /api/acompanhamentos/midias/<id>/arquivo/` (arquivo **privado**, só adotante e ONG do cão).
- Comando diário `python manage.py enviar_lembretes_acompanhamento`: lembrete quando a janela abre, aviso de atraso para a família e resumo para a ONG; não repete e-mails.
- Frontend: envio pelo adotante em "Minha conta"; tela da ONG `/instituicao/acompanhamentos` com filtros (atrasados, pendentes, entregues, futuros) e mídias; alertas no painel (atrasado = urgente, pendente = atenção).
- Testes: `backend/acompanhamentos/tests.py` (11).

**Como testar:** o seed já tem a Bisteca com o 1º mês **atrasado**. Entrar como `ong@audota.local` → painel mostra o alerta; entrar como `cidadao@audota.local` → "Minha conta" → enviar fotos. Rodar o comando de lembretes e ver os e-mails no terminal do Django.

**Faltando:** agendar o comando no servidor (cron) — depende da hospedagem (PENDENCIAS).

## Fase 8 — Denúncias ✅

**Feito:**
- API `/api/denuncias/` (`backend/denuncias/views.py`): criação só por cidadão verificado (multipart, 1 a 5 fotos validadas, latitude/longitude obrigatórias, município ativo, limite de 10 por hora), protocolo `DEN-AAAA-NNNN`, e-mail aos fiscais **sem** identidade.
- Visibilidade: cidadão vê só as próprias (filtro `?protocolo=`); fiscal vê as do seu município; ONG e visitante recebem 403. A lista **nunca** traz o denunciante; o detalhe traz nome, e-mail, telefone e CPF completo **só para o fiscal**, e cada abertura grava `AcessoDadosDenunciante` (quem, quando, IP).
- `POST /api/denuncias/<id>/status/` (só fiscal, com nota; e-mail ao denunciante). Status "arquivada" para denúncia improcedente.
- Fotos privadas em `/api/denuncias/fotos/<id>/arquivo/` (denunciante e fiscal do município).
- Frontend: `DenunciaApi.tsx` (login obrigatório, "Usar minha localização" + campos manuais, fotos), "Minhas denúncias", lista do fiscal com "Abrir caso" e `fiscal/DenunciaDetalhe.tsx` (identidade com aviso de acesso registrado, mapa OpenStreetMap por link, fotos, histórico, mudança de status).
- Testes: `backend/denuncias/tests.py` (12), com os obrigatórios: ONG não vê o denunciante; outro cidadão não vê; fiscal vê e o acesso fica registrado; fiscal de outro município não vê.

**Como testar:** como `cidadao@audota.local`, "Denunciar" → preencher, localização, foto → protocolo. Como `fiscal@audota.local`, "Denúncias" → "Abrir caso". No Django Admin (`admin@audota.local`), "Acessos aos dados do denunciante (auditoria)" mostra o registro.

## Fase 9 — Termos de Uso e Política de Privacidade ✅ (rascunho)

**Feito:**
- Páginas `/termos`, `/privacidade` e `/termo-adocao` (`src/pages/Documentos.tsx`) com aviso de **rascunho sem revisão jurídica** e a versão vigente vinda de `/api/documentos/`.
- Textos em `src/lib/documentos.ts`; versões em `backend/contas/documentos.py`. Regra para o dev: mudou o texto, aumente a versão — o backend recusa aceite de versão antiga, então cada `Consentimento` aponta para o texto que a pessoa leu.
- Links: cadastro (Termos + Privacidade), pedido de adoção (Termo de Adoção + Privacidade), conclusão (Termo de Adoção) e rodapé.

**Faltando:** revisão jurídica dos textos e prazos de retenção (PENDENCIAS P25).

## Fase 10 — Revisão final ✅

- Backend: 85 testes OK; `ruff check .` limpo (configuração do projeto em `backend/ruff.toml`); sem migrações pendentes.
- Frontend: `npm run build` OK nos modos `local` e `api`; `npm run lint` sem erros (2 avisos antigos).
- Relatório completo em `docs/RELATORIO-NOITE.md`.

## Correção — conclusão pela ONG e pedidos em espera ✅

- **D17:** `concluir/` passou a ser da ONG dona do cão, com `data_entrega` (padrão hoje; nem futura nem anterior à aprovação) e `concluido_por`. Marcos contam da data de entrega. Termo de Adoção atualizado desde o aceite bloqueia a conclusão até o adotante usar `aceitar-termo/` em "Minha conta".
- **D18:** status `em_espera`. Aprovar coloca os outros pedidos em espera; desfazer a aprovação ou desistência do aprovado devolve para análise (alerta no painel da ONG); concluir recusa os em espera ("Cão adotado por outra família").
- Migrations `adocoes/0003` (com preenchimento de `data_entrega` das adoções antigas) e `contas/0002` (contexto `reaceite`).
- Frontend: botão de concluir + data de entrega em Pedidos (ONG), filtro "Em espera", "Desfazer aprovação"; Minha conta sem botão de concluir, com aviso de espera e aceite do termo atualizado.

**Como testar:** o seed já tem um pedido de `cidadao@audota.local` para a Paçoca; como `cidadao2@audota.local`, pedir a Paçoca também; como `ong@audota.local`, aprovar o de `cidadao@` (o de `cidadao2@` fica "Em espera"), "Desfazer aprovação" (o outro volta com alerta no Painel) e, aprovando de novo, "Concluir adoção" com a data de entrega.
