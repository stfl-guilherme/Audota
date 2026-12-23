# 03 · Modelo de dados

Banco: PostgreSQL 16 (SQLite aceito só como alternativa de desenvolvimento). Chaves primárias `BigAutoField`. Datas com fuso (`USE_TZ=True`, `America/Sao_Paulo`).

## Diagrama ER

```mermaid
erDiagram
    Municipio ||--o{ Instituicao : "sede"
    Municipio ||--o{ Usuario : "jurisdição do fiscal"
    Municipio ||--o{ Cao : "onde está"
    Municipio ||--o{ PedidoAdocao : "onde o adotante mora"
    Municipio ||--o{ Denuncia : "onde ocorreu"
    Instituicao ||--o{ Usuario : "membros"
    Instituicao ||--o{ Cao : "responsável"
    Cao ||--o{ FotoCao : "fotos"
    Cao ||--o{ Vacina : "vacinas"
    Cao ||--o{ EventoHistorico : "linha do tempo"
    Cao ||--o{ PedidoAdocao : "pedidos"
    Usuario ||--o{ PedidoAdocao : "adotante"
    Usuario ||--o{ Consentimento : "aceites"
    PedidoAdocao ||--o{ Consentimento : "aceites do pedido"
    PedidoAdocao ||--o{ MarcoAcompanhamento : "marcos"
    MarcoAcompanhamento ||--o{ MidiaAcompanhamento : "fotos e vídeos"
    Usuario ||--o{ Denuncia : "denunciante"
    Denuncia ||--o{ FotoDenuncia : "fotos"
    Denuncia ||--o{ HistoricoDenuncia : "andamento"
    Denuncia ||--o{ AcessoDadosDenunciante : "auditoria"
    Usuario ||--o{ AcessoDadosDenunciante : "quem viu"
    SequenciaProtocolo

    Municipio { string nome UK; string slug UK; bool ativo }
    Usuario { string email UK; string nome; string cpf UK "só dígitos"; string telefone; string papel; string nivel_verificacao; string provedor_identidade; datetime email_confirmado_em }
    Instituicao { string nome; string tipo; string telefone; string email; bool ativa }
    Cao { string codigo UK; string nome; string situacao; bool castrado; json sensibilidades; string interno_baia "interno" }
    PedidoAdocao { string protocolo UK; string status; datetime concluido_em }
    MarcoAcompanhamento { string tipo; date previsto_para; datetime entregue_em }
    Denuncia { string protocolo UK; string status; decimal latitude; decimal longitude }
    AcessoDadosDenunciante { datetime acessado_em; string ip }
```

## Entidades

### `municipios.Municipio`
| Campo | Tipo | Regras |
|---|---|---|
| nome | varchar(80) | único |
| slug | slug | único |
| uf | char(2) | padrão `RS` |
| ativo | bool | padrão `False`. Só ativos aparecem na interface e são aceitos em cadastros |

### `instituicoes.Instituicao`
| Campo | Tipo | Regras |
|---|---|---|
| nome | varchar(120) | |
| tipo | choice | `abrigo`, `ong`, `protetor`, `prefeitura` |
| municipio | FK Municipio | **PROTECT** (não se apaga município com instituição) |
| responsavel, telefone, email | texto | dados institucionais, públicos |
| ativa | bool | padrão `True` |

### `contas.Usuario` (modelo de usuário customizado; login por e-mail)
| Campo | Tipo | Regras |
|---|---|---|
| email | email | único; é o login |
| nome | varchar(150) | |
| telefone | varchar(20) | só dígitos |
| cpf | char(11) | só dígitos; único; nulo permitido (ONG, fiscal, equipe) |
| papel | choice | `cidadao`, `instituicao`, `fiscal`, `equipe` |
| instituicao | FK Instituicao, nulo | **PROTECT** (não se apaga ONG com membros) |
| municipio | FK Municipio, nulo | **PROTECT**; jurisdição do fiscal |
| email_confirmado_em | datetime, nulo | |
| nivel_verificacao | choice | `nenhum`, `fraco` (e-mail + CPF + telefone), `forte` (reservado ao gov.br) |
| provedor_identidade | choice | `local`; `govbr` reservado |
| is_active, is_staff, is_superuser, date_joined, last_login | padrão Django | |

**Constraints:** `papel=instituicao ⇒ instituicao não nula`; `papel=fiscal ⇒ municipio não nulo`; `papel=cidadao ⇒ cpf não nulo`.

### `contas.Consentimento`
| Campo | Tipo | Regras |
|---|---|---|
| usuario | FK Usuario | **PROTECT** (prova de consentimento não some junto com a conta; exclusão de conta é anonimização, ver LGPD) |
| documento | choice | `termos_uso`, `politica_privacidade`, `termo_adocao` |
| versao | varchar(20) | versão aceita |
| contexto | choice | `cadastro`, `pedido`, `conclusao` (registros antigos), `reaceite` (termo atualizado depois do pedido) |
| pedido | FK PedidoAdocao, nulo | **PROTECT** |
| ip | IP, nulo | |
| aceito_em | datetime | automático |

### `caes.Cao`
| Grupo | Campos |
|---|---|
| Identificação | `codigo` (único, `CAO-AAAA-NNNN`), `nome`, `sexo` (`macho`/`femea`), `porte` (`pequeno`/`medio`/`grande`), `nascimento` (data), `idade_aproximada`, `peso_kg` (decimal > 0), `microchip`, `raca_provavel`, `avaliado_por` (`cuidador`/`veterinario`), `tamanho_adulto_esperado` |
| Aparência | `pelagem_cor`, `pelagem_cor_hex`, `pelagem_tipo`, `pelagem_queda`, `orelhas`, `cauda`, `olhos`, `sinais_particulares`, `sensibilidades` (JSON lista) |
| Saúde | `castrado`, `castracao_data`, `castracao_motivo_pendente`, `vermifugo_ultima`, `vermifugo_proxima`, `doencas` (JSON lista), `cuidados_especiais`, `deficiencias` |
| Comportamento | `temperamento` (JSON lista), `convive_criancas`/`convive_caes`/`convive_gatos` (`sim`/`nao`/`nao_testado`), `energia` (1–3), `moradia_ideal` (`apartamento`/`quintal`/`ambos`), `observacoes_comportamento` |
| Vínculos | `instituicao` FK **PROTECT**; `municipio` FK **PROTECT** |
| Situação | `situacao` (`disponivel`, `tratamento`, `em_adocao`, `adotado`), `cadastrado_em`, `adotado_em` |
| **Interno (nunca público)** | `interno_como_chegou`, `interno_local_encontrado`, `interno_resgatado_por`, `interno_contato_resgate`, `interno_estado_chegada`, `interno_baia`, `interno_observacoes` |

**Constraints:** `energia` entre 1 e 3; `peso_kg > 0`.

### `caes.FotoCao`
`cao` FK **CASCADE** (foto não existe sem o cão), `arquivo` (imagem, armazenamento público), `posicao` (CSS `object-position`, ex. `50% 30%`), `principal` (bool), `criado_em`, `enviado_por` FK Usuario **SET_NULL**. Constraint: no máximo uma foto principal por cão.

### `caes.Vacina`
`cao` FK **CASCADE**, `nome`, `dose`, `aplicada_em` (data, nulo), `prevista` (data, nulo), `veterinario`.

### `caes.EventoHistorico`
`cao` FK **CASCADE**, `data`, `tipo` (`resgate`, `entrada`, `vacina`, `vermifugo`, `castracao`, `tratamento`, `situacao`, `adocao`, `devolucao`, `acompanhamento`), `descricao`, `responsavel` (texto exibido), `automatico` (bool), `criado_por` FK Usuario **SET_NULL** (o evento fica mesmo se a conta sumir).

### `adocoes.PedidoAdocao`
| Campo | Tipo | Regras |
|---|---|---|
| protocolo | varchar | único, `ADO-AAAA-NNNN` |
| cao | FK Cao | **PROTECT** (cão com pedido não pode ser apagado) |
| adotante | FK Usuario | **PROTECT** |
| municipio | FK Municipio | **PROTECT**; onde o adotante mora |
| moradia, imovel, tem_quintal, outros_animais, motivo | | respostas do formulário |
| status | choice | `novo`, `em_analise`, `em_espera`, `aprovado`, `recusado`, `cancelado`, `concluido` |
| motivo_recusa | texto | |
| decidido_por | FK Usuario, nulo | **SET_NULL** |
| criado_em, decidido_em, concluido_em | datetime | `concluido_em` = quando a ONG registrou a conclusão |
| data_entrega | date, nulo | dia em que a ONG entregou o cão; base dos marcos (D17) |
| concluido_por | FK Usuario, nulo | **SET_NULL**; membro da ONG que concluiu |
| retornou_da_espera_em | datetime, nulo | saiu de `em_espera` e voltou para análise (alerta no painel, D18) |

**Constraints:** um pedido **aberto** (`novo`, `em_analise`, `em_espera`, `aprovado`) por par cão+adotante; no máximo um pedido `aprovado` por cão; no máximo um `concluido` por cão (devolução fora do piloto).

### `acompanhamentos.MarcoAcompanhamento`
`adocao` FK PedidoAdocao **PROTECT**, `tipo` (`mes_1`, `mes_6`, `ano_1`), `previsto_para` (data), `entregue_em`, `relato`, `lembrete_enviado_em`, `aviso_atraso_enviado_em`. Constraint: único por (`adocao`, `tipo`).
A **situação** é calculada, não gravada: `entregue` se `entregue_em`; `atrasado` se hoje > previsto + tolerância; `pendente` se hoje ≥ previsto − antecedência; senão `aguardando`.

### `acompanhamentos.MidiaAcompanhamento`
`marco` FK **CASCADE**, `arquivo` (armazenamento **privado**), `tipo` (`imagem`/`video`), `tamanho_bytes`, `enviado_em`.

### `denuncias.Denuncia`
| Campo | Tipo | Regras |
|---|---|---|
| protocolo | varchar | único, `DEN-AAAA-NNNN` |
| denunciante | FK Usuario | **PROTECT**; obrigatório (nunca anônima) |
| municipio | FK Municipio | **PROTECT** |
| tipo | choice | `agressao`, `abandono`, `acorrentado`, `sem_agua_comida`, `outro` |
| endereco, referencia, descricao | texto | |
| latitude, longitude | decimal(9,6) | obrigatórios; constraints de faixa (−90..90, −180..180) |
| status | choice | `recebida`, `em_analise`, `vistoria`, `resolvida`, `arquivada` |
| criado_em, atualizado_em | datetime | |

### `denuncias.FotoDenuncia`
`denuncia` FK **CASCADE**, `arquivo` (armazenamento **privado**), `enviado_em`.

### `denuncias.HistoricoDenuncia`
`denuncia` FK **CASCADE**, `status`, `nota` (visível ao denunciante), `autor` FK Usuario **SET_NULL**, `criado_em`.

### `denuncias.AcessoDadosDenunciante` (auditoria)
`denuncia` FK **PROTECT** e `usuario` FK **PROTECT** (registro de auditoria não pode sumir por apagar a denúncia ou a conta), `acessado_em`, `ip`, `contexto` (`api_detalhe`).

### `core.SequenciaProtocolo`
`prefixo` (`ADO`, `DEN`, `CAO`), `ano`, `ultimo`. Único por (`prefixo`, `ano`). Lida com `select_for_update()` dentro de transação.

## Correspondência com o frontend (`src/domain/types.ts`)

A API devolve JSON em **snake_case** (padrão Python/DRF), mas com a mesma **forma aninhada** dos tipos do frontend (ex.: `raca_provavel`, `pelagem: {cor, cor_hex, tipo, queda}`, `interno: {...}` só para a ONG). O `src/data/http.ts` converte as chaves para camelCase na chegada e para snake_case na saída, de forma genérica. Os ids numéricos viram texto no front. O município trafega pelo **nome** (`"São João do Polêsine"`), igual ao tipo `Municipio` do front.
