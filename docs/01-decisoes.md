# 01 · Decisões

Legenda: **Decidido (cliente)** = veio do cliente, não reabrir. **Decidido (técnico)** = escolha de implementação, pode ser revista com custo baixo. **Em aberto** = precisa de resposta do cliente; detalhes em `PENDENCIAS.md`.

## Produto

| # | Tema | Situação | Decisão | Motivo |
|---|---|---|---|---|
| D01 | Atores | Decidido (cliente) | Visitante, Cidadão, Instituição, Fiscal, Administração | Cobrem os três fluxos do piloto sem papéis sobrando. |
| D02 | Conta do cidadão | Decidido (cliente) | Uma conta serve para adoção e denúncia | Menos atrito; a mesma pessoa pode adotar e denunciar. |
| D03 | Verificação do cidadão | Decidido (cliente) | Nível "fraco": e-mail confirmado + CPF com dígitos válidos + telefone | Possível de fazer sem custo no piloto. |
| D04 | gov.br | Decidido (cliente) | Fora do piloto; modelo preparado (`nivel_verificacao`, `provedor_identidade`) | Integração exige credenciamento; o campo evita migração dolorosa depois. |
| D05 | Instituições no piloto | Decidido (cliente) | Uma ONG; todos os membros com a mesma permissão; N membros | ONG pequena, sem hierarquia interna. |
| D06 | Denúncia anônima | Decidido (cliente) | Proibida. Exige login, foto e localização | Exigência da prefeitura para coibir denúncias falsas. |
| D07 | Sigilo do denunciante | Decidido (cliente) | Identidade visível só ao fiscal; nunca à ONG nem ao denunciado; acesso registrado em log | Proteção contra retaliação + rastreabilidade. |
| D08 | Acompanhamento do denunciante | Decidido (cliente) | O denunciante vê o status da própria denúncia | Transparência para quem denunciou. |
| D09 | Taxa de adoção | Decidido (cliente) | Sem taxa | Plataforma gratuita. |
| D10 | Fluxo de adoção | Decidido (cliente) | pedido → em análise → aprovado/recusado → concluída (a ONG registra a entrega) | Fluxo da ONG. O aceite do Termo de Adoção é feito pelo adotante no pedido. |
| D11 | Visita domiciliar | Decidido (cliente) | Não existe | Fora da capacidade da ONG. |
| D12 | Acompanhamento pós-adoção | Decidido (cliente) | Obrigatório, 3 marcos (1º mês, 6º mês, 1 ano), fotos e vídeos | Compromisso do termo de adoção. |
| D13 | Limite de upload | Decidido (cliente) | Configurável; imagem 10 MB, vídeo 50 MB | Equilíbrio entre qualidade e custo de armazenamento. |
| D14 | Municípios | Decidido (cliente) | 9 modelados, só São João do Polêsine ativo; a interface lista só os ativos | Piloto em um município, crescimento sem migração. |
| D15 | Fora do piloto | Decidido (cliente) | Rede social, gov.br, pagamentos | Foco. |
| D16 | Stack | Decidido (cliente) | Django + DRF + PostgreSQL; React atual | Conhecimento da equipe. |
| D17 | Conclusão da adoção | Decidido (cliente) | Quem conclui é a **ONG dona do cão**, só com o pedido `aprovado`, informando a **data de entrega** (padrão hoje; nem futura nem anterior à aprovação). Fica registrado quem concluiu. Os marcos de acompanhamento contam da data de entrega. O aceite do Termo de Adoção continua sendo do adotante, no pedido; se a versão do termo mudou, a ONG só conclui depois de o adotante aceitar a versão atual | Antes, o adotante podia marcar o cão como adotado sem ter retirado e os marcos contavam de uma data falsa. Substitui a antiga T16. |
| D18 | Pedidos concorrentes | Decidido (cliente) | Ao aprovar um pedido, os outros pedidos abertos do mesmo cão vão para `em_espera` (não são recusados). Se o aprovado for recusado, cancelado ou o adotante desistir, os em espera voltam para `em_analise` e a ONG é alertada no painel. Na conclusão, os em espera viram `recusado` ("Cão adotado por outra família"). Pedido novo para cão com aprovado entra direto em `em_espera` | Se a adoção aprovada não se concretizar, os outros interessados não foram dispensados. Substitui a antiga T17. |

## Técnicas

| # | Tema | Situação | Decisão | Motivo |
|---|---|---|---|---|
| T01 | Estrutura | Decidido (técnico) | `backend/` na raiz; projeto `config`; apps `contas`, `instituicoes`, `caes`, `adocoes`, `acompanhamentos`, `denuncias`, `municipios` e um app `core` | Um app por domínio. O `core` guarda o que é transversal (protocolos, validação de arquivos, armazenamento) para não criar dependência circular entre apps. |
| T02 | Banco | Decidido (técnico) | PostgreSQL via `docker-compose.yml`; `DATABASE_URL` permite SQLite como alternativa | Docker disponível na máquina de desenvolvimento. O código não usa recurso exclusivo do Postgres. |
| T03 | Autenticação | Decidido (técnico) | Sessão do Django + CSRF; sem JWT | Cookie `HttpOnly` não fica exposto a JavaScript (ao contrário de token no localStorage). |
| T04 | Origem | Decidido (técnico) | Dev: Vite faz proxy de `/api`, `/media` e `/admin` para o Django. Produção: front e API na **mesma origem** (proxy reverso) | Cookies de sessão e CSRF funcionam sem CORS. |
| T05 | Login | Decidido (técnico) | E-mail + senha. Login bloqueado até confirmar o e-mail | Garante que o nível "fraco" sempre inclui e-mail confirmado. |
| T06 | Papel do usuário | Decidido (técnico) | Um campo `papel` no usuário (`cidadao`, `instituicao`, `fiscal`, `equipe`); uma conta tem um papel | Simples para o piloto. Uma pessoa que seja membro da ONG e queira adotar precisa de outra conta (ver `PENDENCIAS.md`). |
| T07 | Arquivos | Decidido (técnico) | Dois armazenamentos do Django (`STORAGES`): `default` (público: fotos de cães, servido em `/media/`) e `privado` (denúncias e acompanhamento, servido **só** por endpoint com permissão) | Fotos de denúncia e do lar do adotante são dados pessoais. Trocar por S3 = trocar a classe no `settings`. |
| T08 | Validação de arquivos | Decidido (técnico) | Tipo pela extensão + assinatura dos primeiros bytes; imagem aberta pelo Pillow; tamanho pelo limite do `settings` | Não confiar no `Content-Type` enviado pelo navegador. |
| T09 | E-mail | Decidido (técnico) | Backend de console no desenvolvimento | Sem serviço externo. |
| T10 | Protocolos | Decidido (técnico) | `ADO-AAAA-NNNN` e `DEN-AAAA-NNNN`, sequência por prefixo e ano numa tabela com `select_for_update` | Mesmo formato do protótipo, sem número repetido com acessos simultâneos. |
| T11 | Fonte de dados do front | Decidido (técnico) | `VITE_DATA_SOURCE=local|api`, padrão `local` | O protótipo continua funcionando para demonstrações. |
| T12 | Login de demonstração | Decidido (técnico) | Só no modo `local`; no modo `api`, login real | Pedido do cliente. |
| T13 | CPF | Decidido (técnico) | Guardado só com dígitos, único; exibido mascarado (`***.456.789-**`) em todo lugar, inclusive no Admin; completo só para o fiscal na tela da denúncia | Pedido do cliente + minimização (LGPD). |
| T14 | Dados internos do cão | Decidido (técnico) | Campos `interno_*` no próprio cão; o serializer público usa **lista fechada** de campos e há teste que garante a ausência | Um teste cobre o risco melhor do que uma tabela separada. |
| T15 | Linha do tempo | Decidido (técnico) | Eventos criados pelo código de serviço (cadastro, vacina aplicada, vermífugo, castração, mudança de situação, adoção, acompanhamento) + eventos manuais da ONG | Explícito e fácil de ler (sem *signals* escondidos). |
| T16 | Conclusão da adoção | Substituída | Virou a decisão do cliente **D17** (a ONG conclui) | — |
| T17 | Outros pedidos ao aprovar | Substituída | Virou a decisão do cliente **D18** (os outros ficam em espera) | — |
| T18 | Marcos | Decidido (técnico) | Datas por meses de calendário (1, 6 e 12 meses após a **data de entrega**, D17). Envio liberado 7 dias antes; atrasado 7 dias depois (ambos configuráveis) | Dá folga ao adotante sem esconder o atraso da ONG. |
| T19 | Situação manual do cão | Decidido (técnico) | A ONG só muda manualmente entre `disponivel` e `tratamento`; `em_adocao` e `adotado` são controlados pelo fluxo de pedido | Evita cão "adotado" sem adoção registrada. |
| T20 | Denúncia: lista × detalhe | Decidido (técnico) | A lista do fiscal não traz a identidade; o detalhe traz e grava o log | O log passa a significar "abriu a denúncia e viu quem denunciou". |
| T21 | Status extra de denúncia | Decidido (técnico) | `arquivada` além dos 4 do protótipo | A prefeitura precisa encerrar denúncias improcedentes/falsas sem marcar como "resolvida". |
| T22 | Status extra de pedido | Decidido (técnico) | `cancelado` (desistência do cidadão), `concluido` e `em_espera` (D18) | Fluxo completo sem apagar registros. |
| T23 | Denúncia no Admin | Decidido (técnico) | O Admin não mostra a identidade do denunciante | Regra "só o fiscal vê". |
| T24 | Consentimentos | Decidido (técnico) | Versões vigentes no backend (`GET /api/documentos/`); o front envia a versão que mostrou; versão desatualizada é recusada | Prova de qual texto a pessoa aceitou. |
| T25 | Redefinição de senha | Decidido (técnico) | Incluída (token padrão do Django, por e-mail) | Sem ela, o piloto real trava no primeiro esquecimento. |
| T26 | Limite de tentativas | Decidido (técnico) | *Throttling* do DRF em login, cadastro e reenvio de e-mail | Proteção básica contra força bruta. |
| T27 | Metadados de mídia | Decidido (técnico) | Serviço único `core/midia.py` chamado depois da validação e antes de salvar, nos três uploads. Fotos regravadas pelo Pillow sem metadados; vídeos remuxados pelo ffmpeg sem metadados e conferidos pelo ffprobe. `EXIGIR_LIMPEZA_VIDEO` (padrão `not DEBUG`) | GPS em foto/vídeo revelaria a casa da família e a posição do denunciante (`06-lgpd.md`). |

## Em aberto

Ver `PENDENCIAS.md` (cada item tem a opção escolhida provisoriamente).
