# 02 · Requisitos

Cada requisito funcional (RF) tem um **critério de aceite** verificável. Entre colchetes, o ator principal.

## Requisitos funcionais

### Contas e acesso

**RF01 — Cadastro de cidadão** [Visitante]
O visitante cria uma conta com nome, e-mail, senha, CPF e telefone, aceitando os Termos de Uso e a Política de Privacidade vigentes.
*Aceite:* CPF com dígitos verificadores inválidos, CPF já usado, e-mail já usado, telefone com menos de 10 dígitos ou sem aceite dos documentos → erro 400 com mensagem em português. Cadastro válido → conta criada com `papel=cidadao`, `nivel_verificacao=nenhum`, dois registros de consentimento (com versão e IP) e um e-mail de confirmação enviado.

**RF02 — Confirmação de e-mail** [Cidadão]
O link do e-mail confirma a conta.
*Aceite:* token válido (até 3 dias) → `email_confirmado_em` preenchido e `nivel_verificacao=fraco`. Token adulterado ou vencido → erro 400. É possível pedir reenvio informando o e-mail (resposta sempre igual, para não revelar se o e-mail existe).

**RF03 — Login e logout** [Todos com conta]
*Aceite:* e-mail + senha corretos de conta confirmada → sessão criada (cookie `HttpOnly`). Conta não confirmada → 403 com aviso para confirmar. Senha errada → 400 genérico. Após 10 tentativas por minuto, 429. Logout encerra a sessão.

**RF04 — Meus dados** [Todos com conta]
*Aceite:* `GET /api/auth/eu/` devolve nome, e-mail, telefone, papel, instituição ou município vinculado e **CPF mascarado**. Visitante recebe 403.

**RF05 — Redefinição de senha** [Todos com conta]
*Aceite:* pedido por e-mail sempre responde 200; link válido permite trocar a senha; link usado ou adulterado é recusado.

**RF06 — Contas de ONG e fiscal** [Administração]
*Aceite:* no Django Admin, a equipe cria usuário com papel `instituicao` (vinculado à ONG) ou `fiscal` (vinculado a um município). O banco recusa usuário de ONG sem instituição e fiscal sem município.

### Municípios

**RF07 — Municípios ativos** [Todos]
*Aceite:* `GET /api/municipios/` lista só municípios com `ativo=True`. No seed, apenas São João do Polêsine. Cadastro de cão, pedido de adoção e denúncia em município inativo → 400.

### Cães

**RF08 — Vitrine pública** [Visitante]
*Aceite:* `GET /api/caes/` sem login lista cães `disponivel` e `em_adocao` (ou todos com `incluir_indisponiveis=1`), com filtros por porte, faixa de idade, município e busca textual. **Nenhum campo interno** (`interno`, contato de resgate, baia, observações internas) aparece.

**RF09 — Ficha pública** [Visitante]
*Aceite:* `GET /api/caes/{codigo}/` devolve aparência, saúde (vacinas, vermífugo, castração), comportamento, fotos e linha do tempo, sem dados internos. Código inexistente → 404.

**RF10 — CRUD de cães pela ONG** [Instituição]
*Aceite:* membro da ONG cria, lista, edita e exclui cães **da própria ONG** (`/api/instituicao/caes/`). O código `CAO-AAAA-NNNN` é gerado. Cão de outra ONG → 404. Exclusão de cão com pedido de adoção → 409. Cidadão, fiscal e visitante → 403.

**RF11 — Fotos do cão** [Instituição]
*Aceite:* upload de imagem JPEG/PNG/WebP até o limite configurado (10 MB). Arquivo maior, de outro tipo ou com extensão falsa → 400. Uma foto pode ser marcada como principal; a principal aparece na vitrine.

**RF12 — Saúde** [Instituição]
*Aceite:* a ONG registra vacinas (nome, dose, aplicada em, prevista, veterinário), vermífugo (última, próxima) e castração (sim/não, data, motivo da pendência).

**RF13 — Linha do tempo automática** [Sistema]
*Aceite:* geram evento automaticamente: cadastro do cão, vacina aplicada nova, vermífugo atualizado, castração marcada, mudança manual de situação, adoção concluída, acompanhamento entregue. A ONG também pode lançar evento manual (resgate, tratamento etc.).

**RF14 — Situação do cão** [Instituição/Sistema]
*Aceite:* a ONG só alterna entre `disponivel` e `tratamento`. Primeiro pedido em cão disponível → `em_adocao`. Recusa/cancelamento do último pedido aberto (inclusive os `em_espera`) → volta a `disponivel`. Conclusão → `adotado`. Tentativa manual de `em_adocao`/`adotado` → 400.

### Adoção

**RF15 — Pedido de adoção** [Cidadão]
*Aceite:* cidadão com `nivel_verificacao` ≥ `fraco` envia moradia, imóvel, quintal, outros animais, motivo, município (ativo), aceite do Termo de Adoção e consentimento da Política de Privacidade nas versões vigentes. Gera protocolo `ADO-AAAA-NNNN`, status `novo` (ou `em_espera` se o cão já tem um pedido `aprovado`, D18), e consentimentos ligados ao pedido. Cão em tratamento ou adotado → 400. Segundo pedido aberto do mesmo cidadão para o mesmo cão → 400. Cidadão sem verificação → 403. A ONG recebe e-mail.

**RF16 — Análise pela ONG** [Instituição]
*Aceite:* a ONG lista os pedidos dos seus cães com nome, e-mail, telefone e **CPF mascarado** do adotante e pode: marcar `em_analise`; aprovar; recusar (com motivo); desfazer uma aprovação (recusar o `aprovado`). Ao aprovar, os outros pedidos abertos do cão (`novo`/`em_analise`) vão para `em_espera`, não para `recusado` (D18). Se o pedido aprovado for recusado ou o adotante desistir, os `em_espera` voltam para `em_analise` e o painel da ONG mostra um alerta para cada um. Pedido `em_espera` não pode ser aprovado (409). Só um pedido aprovado por cão. O adotante recebe e-mail a cada decisão (inclusive ao entrar e sair da espera).

**RF17 — Meus pedidos** [Cidadão]
*Aceite:* o cidadão vê apenas os próprios pedidos e o status. Pedido de outro cidadão → 404. Pedido `em_espera` aparece em "Minha conta" como "Em espera: há outro pedido em andamento para este cão". Pode cancelar enquanto o pedido estiver aberto (`novo`, `em_analise`, `em_espera` ou `aprovado`).

**RF18 — Conclusão da adoção** [Instituição]
*Aceite:* só um membro da ONG dona do cão conclui, e só pedido `aprovado` (D17). Cidadão → 403; ONG de outro cão → 404; outro status → 409. A ONG informa a `data_entrega` (padrão hoje); data futura ou anterior à aprovação → 400. Se o Termo de Adoção mudou desde o aceite do adotante → 400, e as duas telas (pedidos da ONG e "Minha conta") avisam; o adotante aceita a versão atual em "Minha conta" (`aceitar-termo/`) e a ONG pode concluir. Ao concluir: pedido `concluido` com `data_entrega` e `concluido_por`; cão `adotado` (com `adotado_em`); evento de adoção na linha do tempo; **3 marcos** de acompanhamento criados; pedidos `em_espera` do cão viram `recusado` com motivo "Cão adotado por outra família".

### Acompanhamento pós-adoção

**RF19 — Marcos automáticos** [Sistema]
*Aceite:* ao concluir, são criados marcos `mes_1`, `mes_6` e `ano_1` com data prevista = **data de entrega** + 1, 6 e 12 meses (não a data em que a conclusão foi registrada).

**RF20 — Envio pelo adotante** [Cidadão]
*Aceite:* o adotante envia relato + pelo menos um arquivo (imagem ≤ 10 MB ou vídeo MP4/MOV/WebM ≤ 50 MB) para um marco seu, a partir de 7 dias antes da data prevista. O marco fica `entregue` e entra evento na linha do tempo. Envio antecipado demais, marco de outra pessoa ou marco já entregue → erro.

**RF21 — Painel da ONG** [Instituição]
*Aceite:* a ONG vê os marcos das adoções dos seus cães com situação `aguardando` (ainda não abriu), `pendente` (janela aberta), `atrasado` (mais de 7 dias após a data prevista sem envio) e `entregue`, consegue abrir as fotos/vídeos e o painel mostra alertas para atrasados e pendentes.

**RF22 — Lembretes por e-mail** [Sistema]
*Aceite:* o comando `python manage.py enviar_lembretes_acompanhamento` envia um lembrete quando a janela abre e um aviso quando atrasa, **uma vez cada** por marco (rodar duas vezes não duplica). A ONG recebe resumo dos atrasados.

### Denúncias

**RF23 — Abertura** [Cidadão]
*Aceite:* cidadão verificado envia tipo, município ativo, endereço, referência opcional, latitude e longitude, descrição (≥ 10 caracteres) e **pelo menos uma foto**. Sem foto ou sem localização → 400. Visitante → 403. Gera protocolo `DEN-AAAA-NNNN`, status `recebida`, histórico inicial. Fiscais do município recebem e-mail **sem** a identidade do denunciante.

**RF24 — Minhas denúncias** [Cidadão]
*Aceite:* o denunciante vê apenas as próprias denúncias (lista, busca por protocolo, detalhe com histórico e fotos). Denúncia de outro → 404.

**RF25 — Painel do fiscal** [Fiscal]
*Aceite:* o fiscal lista as denúncias do **seu município** (sem identidade na lista), filtra por status e muda o status com nota (visível ao denunciante). Denúncia de outro município → 404.

**RF26 — Identidade do denunciante e auditoria** [Fiscal]
*Aceite:* o detalhe da denúncia para o fiscal mostra nome, e-mail, telefone e CPF **completo** do denunciante e grava um registro (`quem`, `quando`, `IP`) em `AcessoDadosDenunciante`. ONG, outros cidadãos e visitante nunca recebem esses dados. O log é somente leitura no Admin.

### Termos e relatórios

**RF27 — Termos e Privacidade** [Todos]
*Aceite:* páginas públicas de Termos de Uso, Política de Privacidade e Termo de Adoção (marcadas como RASCUNHO), com a versão exibida igual à de `GET /api/documentos/`. Os formulários de cadastro e de adoção têm link para elas.

**RF28 — Relatórios** [Instituição, Fiscal]
*Aceite:* `GET /api/relatorios/adocoes/` devolve as adoções concluídas (data, município, dias até a adoção). Cidadão e visitante → 403.

## Requisitos não funcionais

| # | Requisito | Como verificar |
|---|---|---|
| RNF01 | Idioma: toda interface, mensagens de erro e documentação em português do Brasil com acentos | Revisão |
| RNF02 | Segurança de sessão: cookie de sessão `HttpOnly`; CSRF obrigatório em toda requisição que altera dados; em produção, `Secure` e HTTPS | Teste de CSRF + `settings` |
| RNF03 | Mesma origem em produção (proxy reverso servindo `dist/` e encaminhando `/api`, `/admin`, `/media`) | `07-setup.md` |
| RNF04 | Segredos só em `.env` (ignorado pelo git); `.env.example` documentado | Revisão |
| RNF05 | Permissões testadas automaticamente: visitante não vê dados internos; ONG não vê denunciante; cidadão não vê dados de outro; fiscal vê e gera log | `python manage.py test` |
| RNF06 | Uploads: tipo verificado pelo conteúdo, tamanho limitado por `settings` (`AUDOTA_UPLOAD_MAX_IMAGEM_MB`, `AUDOTA_UPLOAD_MAX_VIDEO_MB`) | Testes |
| RNF07 | Arquivos privados (denúncia, acompanhamento) nunca servidos em URL pública | Teste + `settings` |
| RNF08 | Armazenamento trocável (S3 ou similar) sem mudar models | `STORAGES` |
| RNF09 | Compatível com PostgreSQL 16; nada exclusivo de um banco | Testes rodam no Postgres |
| RNF10 | O modo `local` do frontend continua compilando e funcionando | `npm run build` |
| RNF11 | Acessibilidade: manter o padrão atual (rótulos, foco visível, contraste) nas telas novas | Revisão |
| RNF12 | Visual: paleta, componentes e mascote Caramelo do protótipo | Revisão |
| RNF13 | Código comentado explicando o **porquê** das regras de negócio | Revisão |
| RNF14 | Auditoria: registros de acesso ao denunciante não podem ser editados nem apagados pelo Admin | Teste do Admin |
| RNF15 | Limite de tentativas em login/cadastro/reenvio | *Throttling* do DRF |
