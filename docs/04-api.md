# 04 · API

Base: `/api/`. Formato JSON em snake_case (uploads em `multipart/form-data`). Autenticação por **sessão do Django**; toda requisição que altera dados precisa do cabeçalho `X-CSRFToken` com o valor do cookie `csrftoken` (obtido em `GET /api/auth/csrf/`).

Erros seguem o padrão do DRF: `{"campo": ["mensagem"]}` para validação (400) ou `{"detail": "mensagem"}` (401/403/404/409/429). Todas as mensagens em português.

## Atores e classes de permissão

| Classe (`contas/permissoes.py`) | Quem passa |
|---|---|
| `AllowAny` | todos, inclusive visitante |
| `EhCidadaoVerificado` | `papel=cidadao` e `nivel_verificacao` em (`fraco`, `forte`) |
| `EhMembroInstituicao` | `papel=instituicao`, com instituição ativa |
| `EhFiscal` | `papel=fiscal`, com município |
| `EhInstituicaoOuFiscal` | um dos dois acima |

Além disso, cada *queryset* é filtrado pelo dono: o cidadão só enxerga o que é seu, a ONG só os seus cães, o fiscal só o seu município. Objeto fora do escopo responde **404** (não 403), para não confirmar que existe.

Legenda da tabela: V = visitante, C = cidadão verificado, I = instituição, F = fiscal.

## Resumo dos endpoints

| Método e caminho | V | C | I | F | Observação |
|---|---|---|---|---|---|
| `GET auth/csrf/` | ✔ | ✔ | ✔ | ✔ | Define o cookie `csrftoken` |
| `POST auth/cadastro/` | ✔ | | | | Cria cidadão |
| `POST auth/confirmar-email/` | ✔ | ✔ | | | |
| `POST auth/reenviar-confirmacao/` | ✔ | | | | Sempre 200 |
| `POST auth/login/` | ✔ | | | | |
| `POST auth/logout/` | | ✔ | ✔ | ✔ | |
| `GET auth/eu/` | | ✔* | ✔ | ✔ | *qualquer conta logada |
| `POST auth/senha/esqueci/` | ✔ | | | | Sempre 200 |
| `POST auth/senha/redefinir/` | ✔ | | | | |
| `GET documentos/` | ✔ | ✔ | ✔ | ✔ | Versões vigentes |
| `GET municipios/` | ✔ | ✔ | ✔ | ✔ | Só ativos |
| `GET instituicoes/`, `GET instituicoes/{id}/` | ✔ | ✔ | ✔ | ✔ | Dados institucionais públicos |
| `GET caes/`, `GET caes/{codigo}/` | ✔ | ✔ | ✔ | ✔ | Serializer público |
| `GET/POST instituicao/caes/` | | | ✔ | | Só cães da própria ONG |
| `GET/PATCH/DELETE instituicao/caes/{id}/` | | | ✔ | | |
| `POST instituicao/caes/{id}/fotos/` | | | ✔ | | multipart |
| `PATCH/DELETE instituicao/fotos/{id}/` | | | ✔ | | |
| `POST instituicao/caes/{id}/eventos/` | | | ✔ | | Evento manual |
| `GET/POST pedidos/` | | ✔ | ✔ (só GET) | | C: os seus; I: dos seus cães |
| `GET pedidos/{id}/` | | ✔ | ✔ | | |
| `POST pedidos/{id}/analisar/` · `aprovar/` · `recusar/` · `concluir/` | | | ✔ | | Só a ONG dona do cão |
| `POST pedidos/{id}/cancelar/` · `aceitar-termo/` | | ✔ | | | Só o adotante |
| `GET acompanhamentos/?situacao=` | | ✔ | ✔ | | C: os seus; I: das suas adoções |
| `POST acompanhamentos/{id}/entregar/` | | ✔ | | | multipart |
| `GET acompanhamentos/midias/{id}/arquivo/` | | ✔ | ✔ | | Arquivo privado |
| `GET/POST denuncias/` | | ✔ | | ✔ (só GET) | C: as suas; F: do município, sem identidade |
| `GET denuncias/{id}/` | | ✔ | | ✔ | F: com identidade **e log** |
| `POST denuncias/{id}/status/` | | | | ✔ | |
| `GET denuncias/fotos/{id}/arquivo/` | | ✔ | | ✔ | Arquivo privado |
| `GET relatorios/adocoes/` | | | ✔ | ✔ | |

Instituição e fiscal recebem **403** em todas as rotas de cidadão (e vice-versa).

## Contas

### `POST /api/auth/cadastro/`
```json
{
  "nome": "Maria da Silva",
  "email": "maria@exemplo.com",
  "senha": "uma-senha-forte",
  "cpf": "529.982.247-25",
  "telefone": "(55) 99999-0000",
  "aceite_termos_uso": "2026.1",
  "aceite_politica_privacidade": "2026.1"
}
```
201 → `{"detail": "Conta criada. Enviamos um link de confirmação para o seu e-mail."}`
400 → `{"cpf": ["CPF inválido."]}`, `{"aceite_termos_uso": ["Os Termos de Uso foram atualizados. Recarregue a página e leia a versão atual."]}`

### `POST /api/auth/confirmar-email/`
`{"token": "..."}` → 200 `{"detail": "E-mail confirmado."}`

### `POST /api/auth/login/`
`{"email": "...", "senha": "..."}` → 200 com o mesmo corpo de `auth/eu/`. 403 se o e-mail não foi confirmado.

### `GET /api/auth/eu/`
```json
{
  "id": 7, "nome": "Maria da Silva", "email": "maria@exemplo.com",
  "telefone": "55999990000", "cpf_mascarado": "***.982.247-**",
  "papel": "cidadao", "nivel_verificacao": "fraco", "provedor_identidade": "local",
  "instituicao": null, "municipio": null
}
```
Para membro de ONG, `"instituicao": {"id": 1, "nome": "...", "municipio": "São João do Polêsine"}`. Para fiscal, `"municipio": "São João do Polêsine"`.

### Senha
`POST auth/senha/esqueci/` `{"email"}` → 200 sempre. `POST auth/senha/redefinir/` `{"uid", "token", "senha"}` → 200.

### `GET /api/documentos/`
```json
{ "termos_uso": "2026.1", "politica_privacidade": "2026.1", "termo_adocao": "2026.1" }
```

## Cães

### `GET /api/caes/?porte=medio&idade=adulto&municipio=São João do Polêsine&busca=caramelo&incluir_indisponiveis=1`
Lista com o serializer público:
```json
[{
  "id": 1, "codigo": "CAO-2026-0012", "nome": "Paçoca", "sexo": "femea", "porte": "medio",
  "nascimento": "2024-11-20", "idade_aproximada": true, "peso_kg": 14.0, "microchip": null,
  "raca_provavel": "SRD (vira-lata caramelo)", "avaliado_por": "veterinario",
  "pelagem": {"cor": "caramelo", "cor_hex": "#D98A3A", "tipo": "curta", "queda": "media"},
  "orelhas": "caidas", "cauda": "longa", "olhos": "castanhos", "sinais_particulares": "Mancha clara no peito",
  "sensibilidades": ["Medo de fogos"], "tamanho_adulto_esperado": null,
  "municipio": "São João do Polêsine", "instituicao_id": 1, "situacao": "em_adocao",
  "castrado": true, "castracao": {"data": "2026-10-03", "motivo_pendente": ""},
  "vacinas": [{"id": 3, "nome": "V10", "dose": "Reforço anual", "aplicada_em": "2026-08-24", "prevista": "2027-08-24", "veterinario": "Dra. Júlia"}],
  "vermifugo": {"ultima": "2026-11-12", "proxima": "2027-02-10"},
  "doencas": [], "cuidados_especiais": "", "deficiencias": "",
  "comportamento": {"temperamento": ["calma"], "criancas": "sim", "caes": "sim", "gatos": "sim", "energia": 2, "moradia": "ambos", "observacoes": "..."},
  "historico": [{"data": "2026-09-18T10:00:00-03:00", "tipo": "entrada", "descricao": "Cadastro no Audota", "responsavel": "ONG ..."}],
  "foto": {"arquivo": "/media/caes/pacoca.jpg", "posicao": "50% 8%"},
  "fotos": [{"id": 1, "arquivo": "/media/caes/pacoca.jpg", "posicao": "50% 8%", "principal": true}],
  "cadastrado_em": "2026-09-18T10:00:00-03:00", "adotado_em": null
}]
```
Nunca contém `interno`.

### `POST /api/instituicao/caes/` e `PATCH /api/instituicao/caes/{id}/`
Mesma forma do público (sem `codigo`, `historico`, `fotos`, `cadastrado_em`, `adotado_em`, que são do sistema), mais `interno`:
```json
{
  "nome": "Bidu", "sexo": "macho", "porte": "pequeno", "nascimento": "2025-06-01", "idade_aproximada": true,
  "peso_kg": 6.5, "raca_provavel": "SRD", "avaliado_por": "cuidador",
  "pelagem": {"cor": "preta", "cor_hex": "#222222", "tipo": "curta", "queda": "pouca"},
  "orelhas": "caidas", "cauda": "longa", "olhos": "castanhos", "sensibilidades": [],
  "situacao": "disponivel", "castrado": false, "castracao": {"data": null, "motivo_pendente": "filhote"},
  "vacinas": [{"nome": "V10", "dose": "1ª dose", "aplicada_em": "2026-12-01", "prevista": "2026-12-22", "veterinario": "Dra. Júlia"}],
  "vermifugo": {"ultima": "2026-12-01", "proxima": "2027-03-01"},
  "doencas": [], "comportamento": {"temperamento": ["brincalhão"], "criancas": "sim", "caes": "sim", "gatos": "nao_testado", "energia": 3, "moradia": "ambos", "observacoes": ""},
  "interno": {"como_chegou": "resgatado_na_rua", "local_encontrado": "Praça", "resgatado_por": "Voluntária", "contato_resgate": "", "estado_chegada": "saudavel", "baia": "B-02", "observacoes_internas": ""}
}
```
`vacinas` tem semântica de **substituição**: a lista enviada passa a ser a carteira do cão. O município é o da instituição (pode ser enviado, desde que ativo).
`situacao` aceita só `disponivel` e `tratamento`.

### `POST /api/instituicao/caes/{id}/fotos/` (multipart)
Campos: `arquivo` (imagem), `posicao` (opcional, padrão `50% 50%`), `principal` (`true`/`false`). A primeira foto vira principal automaticamente.

### `POST /api/instituicao/caes/{id}/eventos/`
`{"data": "2026-12-20T10:00", "tipo": "tratamento", "descricao": "Início do tratamento de pele", "responsavel": "Dr. Paulo"}`

## Adoção

### `POST /api/pedidos/`
```json
{
  "cao_id": 1, "municipio": "São João do Polêsine", "moradia": "casa", "imovel": "proprio",
  "tem_quintal": true, "outros_animais": "Um gato castrado", "motivo": "Conhecemos a Paçoca na feira.",
  "aceite_termo_adocao": "2026.1", "aceite_politica_privacidade": "2026.1"
}
```
201 →
```json
{
  "id": 4, "protocolo": "ADO-2026-0004", "cao_id": 1, "cao": {"codigo": "CAO-2026-0012", "nome": "Paçoca", "foto": {...}},
  "adotante": "Maria da Silva", "municipio": "São João do Polêsine", "moradia": "casa", "imovel": "proprio",
  "tem_quintal": true, "outros_animais": "...", "motivo": "...", "status": "novo", "motivo_recusa": "",
  "criado_em": "...", "decidido_em": null, "concluido_em": null, "data_entrega": null, "concluido_por": null,
  "retornou_da_espera_em": null, "versao_termo_aceita": "2026.1", "termo_desatualizado": false
}
```
- `status`: `novo`, `em_analise`, `em_espera`, `aprovado`, `recusado`, `cancelado`, `concluido`. Se o cão já tem pedido aprovado, o pedido nasce `em_espera`.
- `termo_desatualizado`: `true` quando o Termo de Adoção mudou depois do aceite (só em pedido aberto). Enquanto for `true`, `concluir/` responde 400.
- `retornou_da_espera_em`: preenchido quando o pedido saiu da espera e voltou para análise; o painel da ONG mostra alerta enquanto ele estiver `em_analise`.
Para a ONG, o pedido traz também `adotante_contato: {"nome", "email", "telefone", "cpf_mascarado"}`.

### Ações
- `POST pedidos/{id}/analisar/` → `novo` → `em_analise`.
- `POST pedidos/{id}/aprovar/` → `novo`/`em_analise` → `aprovado`. Os outros `novo`/`em_analise` do cão vão para `em_espera`.
- `POST pedidos/{id}/recusar/` `{"motivo": "..."}` → de `novo`/`em_analise`/`em_espera`/`aprovado` → `recusado`. Recusar o `aprovado` (desfazer a aprovação) devolve os `em_espera` para `em_analise`.
- `POST pedidos/{id}/cancelar/` → adotante desiste (de qualquer status aberto). Se era o `aprovado`, os `em_espera` voltam para `em_analise`.
- `POST pedidos/{id}/concluir/` `{"data_entrega": "2026-12-20"}` (opcional; padrão hoje) → **ONG**, `aprovado` → `concluido`. Grava `data_entrega` e `concluido_por`, cria os 3 marcos a partir da data de entrega e recusa os `em_espera` do cão ("Cão adotado por outra família"). Cidadão → 403; ONG de outro cão → 404. 400 → `{"detail": "A data de entrega não pode ser no futuro."}`, `"... anterior à aprovação do pedido."` ou termo desatualizado.
- `POST pedidos/{id}/aceitar-termo/` `{"aceite_termo_adocao": "2026.2"}` → **adotante**, pedido aberto com termo desatualizado: grava o novo aceite (`Consentimento` com contexto `reaceite`). Versão antiga → 400.

Transição inválida → 409 `{"detail": "Este pedido não pode ser aprovado no status atual (Recusado)."}`.

## Acompanhamento

### `GET /api/acompanhamentos/?situacao=atrasado`
```json
[{
  "id": 1, "tipo": "mes_1", "tipo_texto": "1º mês", "previsto_para": "2026-12-06", "abre_em": "2026-11-29",
  "atrasa_em": "2026-12-13", "situacao": "atrasado", "entregue_em": null, "relato": "",
  "adocao": {"id": 2, "protocolo": "ADO-2026-0002", "concluido_em": "...", "data_entrega": "2026-11-06", "adotante": "Maria da Silva",
             "cao": {"id": 10, "codigo": "CAO-2026-0024", "nome": "Bisteca", "foto": {...}}},
  "midias": [{"id": 1, "tipo": "imagem", "url": "/api/acompanhamentos/midias/1/arquivo/", "tamanho_bytes": 123456}]
}]
```

### `POST /api/acompanhamentos/{id}/entregar/` (multipart)
Campos: `relato` (texto), `arquivos` (um ou mais). Imagem: JPEG/PNG/WebP até 10 MB. Vídeo: MP4/MOV/WebM até 50 MB.

## Denúncias

### `POST /api/denuncias/` (multipart)
Campos: `tipo`, `municipio`, `endereco`, `referencia`, `latitude`, `longitude`, `descricao`, `fotos` (1 a 5 imagens JPG/PNG/WebP). Só cidadão verificado; limite de 10 por hora por conta (`THROTTLE_DENUNCIA`).
201 → `{"id": 9, "protocolo": "DEN-2026-0009", "status": "recebida", ...}`

### `GET /api/denuncias/` (fiscal)
```json
[{"id": 9, "protocolo": "DEN-2026-0009", "tipo": "abandono", "municipio": "São João do Polêsine",
  "endereco": "...", "referencia": "", "latitude": "-29.660000", "longitude": "-53.450000",
  "descricao": "...", "status": "recebida", "criado_em": "...", "atualizado_em": "...",
  "historico": [{"data": "...", "status": "recebida", "nota": "Denúncia registrada pelo app"}],
  "fotos": ["/api/denuncias/fotos/12/arquivo/"]}]
```
Sem dados do denunciante.

### `GET /api/denuncias/{id}/` (fiscal)
Igual ao item da lista, mais:
```json
"denunciante": {"nome": "Maria da Silva", "email": "maria@exemplo.com", "telefone": "55999990000", "cpf": "529.982.247-25"}
```
Cada chamada grava um `AcessoDadosDenunciante`.

### `POST /api/denuncias/{id}/status/`
`{"status": "vistoria", "nota": "Vistoria realizada; tutor orientado."}` → 200 com a denúncia (sem identidade).

## Relatórios

### `GET /api/relatorios/adocoes/`
`[{"data": "2026-11-07T...", "municipio": "São João do Polêsine", "dias_ate_adocao": 135}]`
