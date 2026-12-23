# 05 · Fluxos e máquinas de estado

## Adoção (`PedidoAdocao.status`)

```mermaid
stateDiagram-v2
    [*] --> novo: cidadão envia pedido\n(aceita Termo de Adoção + Privacidade)
    novo --> em_analise: ONG "analisar"
    novo --> aprovado: ONG aprova
    em_analise --> aprovado: ONG aprova
    [*] --> em_espera: cidadão envia pedido\ne o cão já tem um aprovado
    novo --> em_espera: outro pedido do cão foi aprovado
    em_analise --> em_espera: outro pedido do cão foi aprovado
    em_espera --> em_analise: o aprovado foi recusado\nou o adotante dele desistiu\n(alerta no painel da ONG)
    em_espera --> recusado: adoção do cão concluída\n("Cão adotado por outra família")\nou ONG recusa
    novo --> recusado: ONG recusa
    em_analise --> recusado: ONG recusa
    aprovado --> recusado: ONG desfaz a aprovação
    novo --> cancelado: adotante desiste
    em_analise --> cancelado: adotante desiste
    em_espera --> cancelado: adotante desiste
    aprovado --> cancelado: adotante desiste
    aprovado --> concluido: ONG registra a entrega\n(data de entrega; termo aceito na versão atual)
    recusado --> [*]
    cancelado --> [*]
    concluido --> [*]
```

Efeitos colaterais (no código de serviço `adocoes/servicos.py`):

| Transição | Efeito no cão | Outros efeitos |
|---|---|---|
| → `novo` / `em_espera` (criação) | `disponivel` → `em_adocao` | Consentimentos gravados; e-mail para a ONG. Nasce `em_espera` se o cão já tem um `aprovado` |
| → `aprovado` | continua `em_adocao` | Outros `novo`/`em_analise` do cão → `em_espera`; e-mail ao adotante e a quem ficou em espera |
| `aprovado` → `recusado`/`cancelado` | continua `em_adocao` se houver em espera | `em_espera` → `em_analise` com `retornou_da_espera_em` (alerta no painel da ONG); e-mail a quem voltou |
| → `recusado`/`cancelado` | se não sobrou pedido aberto: `em_adocao` → `disponivel` | e-mail ao adotante (na recusa) |
| → `concluido` (pela ONG) | → `adotado`, `adotado_em` = agora | Grava `data_entrega` e `concluido_por`; evento "adoção" na linha do tempo; **3 marcos criados a partir da data de entrega**; `em_espera` → `recusado` ("Cão adotado por outra família") |

Pedidos abertos (contam para "um pedido por cidadão e cão" e para liberar o cão): `novo`, `em_analise`, `em_espera`, `aprovado`. Se o Termo de Adoção mudou desde o aceite do pedido, `concluir` é bloqueado até o adotante aceitar a versão atual (`aceitar-termo/`).

## Situação do cão (`Cao.situacao`)

```mermaid
stateDiagram-v2
    [*] --> disponivel: cadastro
    [*] --> tratamento: cadastro
    disponivel --> tratamento: ONG (manual)
    tratamento --> disponivel: ONG (manual)
    disponivel --> em_adocao: primeiro pedido aberto
    em_adocao --> disponivel: último pedido aberto encerrado
    em_adocao --> adotado: adoção concluída
    adotado --> [*]
```

## Acompanhamento (`MarcoAcompanhamento`, situação calculada)

Datas: `previsto` = **data de entrega** + 1, 6 ou 12 meses. `abre_em` = previsto − `AUDOTA_ACOMPANHAMENTO_ANTECEDENCIA_DIAS` (7). `atrasa_em` = previsto + `AUDOTA_ACOMPANHAMENTO_TOLERANCIA_DIAS` (7).

```mermaid
stateDiagram-v2
    [*] --> aguardando: ONG conclui a adoção\n(3 marcos criados)
    aguardando --> pendente: hoje ≥ abre_em\n(lembrete por e-mail)
    pendente --> atrasado: hoje > atrasa_em\n(aviso por e-mail + alerta no painel da ONG)
    pendente --> entregue: adotante envia relato + fotos/vídeos
    atrasado --> entregue: adotante envia relato + fotos/vídeos
    entregue --> [*]
```

O comando `enviar_lembretes_acompanhamento` (rodar 1× por dia, via cron) envia o lembrete na passagem para `pendente` e o aviso na passagem para `atrasado`, gravando `lembrete_enviado_em` / `aviso_atraso_enviado_em` para nunca repetir.

## Denúncia (`Denuncia.status`)

```mermaid
stateDiagram-v2
    [*] --> recebida: cidadão logado envia\n(foto + localização obrigatórias)
    recebida --> em_analise: fiscal
    em_analise --> vistoria: fiscal
    vistoria --> resolvida: fiscal
    recebida --> arquivada: fiscal (improcedente/falsa)
    em_analise --> arquivada: fiscal
    vistoria --> arquivada: fiscal
    em_analise --> recebida: fiscal (reabrir)
    resolvida --> em_analise: fiscal (reabrir)
    arquivada --> em_analise: fiscal (reabrir)
```

No piloto o fiscal pode escolher **qualquer** status diferente do atual (como no protótipo); o diagrama mostra o uso esperado. Toda mudança grava `HistoricoDenuncia` com a nota, que o denunciante lê em "Minhas denúncias".

### Quem vê o quê numa denúncia

```mermaid
sequenceDiagram
    actor C as Cidadão (denunciante)
    participant API
    actor F as Fiscal do município
    actor O as ONG
    C->>API: POST /denuncias/ (fotos, lat/long)
    API-->>C: protocolo DEN-AAAA-NNNN
    API-->>F: e-mail "nova denúncia" (sem identidade)
    F->>API: GET /denuncias/ (lista, sem identidade)
    F->>API: GET /denuncias/{id}/
    API->>API: grava AcessoDadosDenunciante(fiscal, IP, agora)
    API-->>F: denúncia + nome, e-mail, telefone, CPF completo
    F->>API: POST /denuncias/{id}/status/ (nota)
    C->>API: GET /denuncias/{id}/
    API-->>C: status + histórico (sem dados de quem fiscalizou)
    O->>API: GET /denuncias/
    API-->>O: 403
```
