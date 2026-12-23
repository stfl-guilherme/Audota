# Relatório da noite 2 — 23/12/2026

Branch: `dev`. Duas tarefas, dois commits, nenhum push.

| Tarefa | Commit | Validação antes do commit |
|---|---|---|
| 1 — Conclusão pela ONG e pedidos em espera | `2a1674b fix(adocao): conclusão pela ONG e pedidos concorrentes em espera` | 98 testes OK · ruff OK · `npm run build` OK |
| 2 — Metadados de localização de fotos e vídeos | `a51a095 fix(lgpd): remove metadados de localização de fotos e vídeos` | 114 testes OK · ruff OK · `npm run build` OK |

## Tarefa 1 — Regras de adoção

### Feito
**1A. Quem conclui é a ONG (decisão do cliente D17)**
- `POST /api/pedidos/{id}/concluir/` agora é **só da ONG dona do cão** e só para pedido `aprovado`. Cidadão → 403. ONG de outro cão → 404 (o pedido nem aparece para ela). Outro status → 409.
- Corpo `{"data_entrega": "AAAA-MM-DD"}`, opcional (padrão hoje). Data futura → 400. Data anterior à aprovação → 400.
- Ficam gravados `data_entrega` (dia da entrega) e `concluido_por` (membro da ONG), além de `concluido_em` (quando foi registrado no sistema).
- Os marcos de acompanhamento (1º mês, 6º mês, 1 ano) contam da **data de entrega**. O relatório de adoções também usa essa data.
- O Termo de Adoção continua sendo aceito pelo adotante, no pedido. Se a versão do termo mudou desde o aceite, `termo_desatualizado` vem `true` no pedido e `concluir` responde 400. O adotante aceita a versão atual em "Minha conta" (novo endpoint `POST pedidos/{id}/aceitar-termo/`, gravado como `Consentimento` com contexto `reaceite`). As duas telas avisam.
- Frontend: o botão de concluir saiu de "Minha conta". Em Pedidos (ONG), o pedido aprovado mostra um campo **Data de entrega** (mínimo = dia da aprovação, máximo = hoje) e o botão **Concluir adoção**.

**1B. Aprovar coloca os outros em espera (decisão do cliente D18)**
- Novo status `em_espera`.
- Aprovar: os outros `novo`/`em_analise` do mesmo cão → `em_espera`, com e-mail avisando.
- Recusar o aprovado (botão "Desfazer aprovação"), ou o adotante dele desistir: os `em_espera` → `em_analise`, com `retornou_da_espera_em` preenchido. O Painel da ONG mostra um alerta para cada um, e Pedidos mostra uma faixa "Voltou para análise…". O alerta some quando a ONG decide o pedido.
- Concluir: os `em_espera` do cão → `recusado`, motivo "Cão adotado por outra família".
- Pedido novo para cão que já tem aprovado nasce `em_espera`.
- Em "Minha conta", o cidadão vê "Em espera: há outro pedido em andamento para este cão".
- A máquina de estados (`docs/05-fluxos.md`) foi atualizada.

**Migrations novas:** `adocoes/0003_conclusao_pela_ong_e_espera.py` (campos, status, constraint e preenchimento de `data_entrega` nas adoções já concluídas) e `contas/0002_conclusao_pela_ong_e_espera.py` (contexto `reaceite`). Já aplicadas no banco de desenvolvimento: a adoção do Bisteca recebeu `data_entrega` = 07/11/2026.

**Testes novos/ajustados** (`adocoes/tests.py`): cidadão não conclui (403); ONG de outro cão não conclui (404); data futura e data anterior à aprovação rejeitadas; marcos contam da data de entrega; termo atualizado bloqueia até o novo aceite; aprovar coloca em espera; pedido novo entra em espera; recusar o aprovado e desistência do aprovado devolvem para análise; quem espera e desiste não mexe no aprovado; pedido em espera não pode ser aprovado; concluir recusa os em espera.

**Docs:** 01 (D17 e D18 como "Decidido (cliente)"; T16/T17 marcadas como substituídas), 02, 03, 04, 05, 00, PROGRESSO. P10 e P11 saíram de PENDENCIAS.

### Faltou / atenção
- **Modo `local` (protótipo):** continua com o comportamento antigo (aprovar = adotado). As regras novas valem no modo `api`, que é o sistema real.
- **Sem teste clicando no navegador** (P33 continua). Telas validadas por build, tipos e lint. Vale um passeio pelas telas abaixo antes de mostrar ao cliente.

### Como testar clicando (modo api, senha `audota-dev-123`)
1. Como `cidadao2@audota.local`: abrir a **Paçoca** → "Quero adotar" (o seed já tem um pedido de `cidadao@` para ela).
2. Como `ong@audota.local` → **Pedidos**: aprovar o pedido de `cidadao@`. O de `cidadao2@` vai para "Em espera" (filtro "Em espera").
3. Como `cidadao2@` → **Minha conta**: o pedido aparece "Em espera: há outro pedido em andamento para este cão". Não há botão de concluir.
4. Como `ong@` → Pedidos → no aprovado, **Desfazer aprovação** (com motivo). O de `cidadao2@` volta para "Em análise" com a faixa "Voltou para análise", e o **Painel** mostra o alerta.
5. Aprovar um deles de novo → no aprovado, escolher a **Data de entrega** (tente uma data futura: o campo não deixa e a API recusa) → **Concluir adoção**. O outro pedido fica "Recusado — Cão adotado por outra família". Em Acompanhamentos, os marcos aparecem contados da data de entrega.
6. Termo desatualizado: só dá para ver mudando a versão do termo em `backend/contas/documentos.py` (o teste automatizado `test_termo_atualizado_bloqueia_conclusao_ate_novo_aceite` cobre isso).

## Tarefa 2 — Metadados de localização

### Pontos de upload e formatos (levantamento)
| Ponto | Endpoint | Quem envia | Armazenamento | Formatos |
|---|---|---|---|---|
| Foto de cão | `POST /api/instituicao/caes/{id}/fotos/` (`caes/views.py`) | ONG | público (`/media/caes/`) | JPEG, PNG, WebP ≤ 10 MB |
| Fotos de denúncia | `POST /api/denuncias/` (`denuncias/views.py`) | Cidadão | privado | JPEG, PNG, WebP ≤ 10 MB (até 5) |
| Acompanhamento | `POST /api/acompanhamentos/{id}/entregar/` (`acompanhamentos/views.py`) | Adotante | privado | Imagem JPEG/PNG/WebP ≤ 10 MB; vídeo MP4/MOV/WebM ≤ 50 MB (até 10 arquivos) |

HEIC/HEIF **não** era aceito. Continua recusado, agora com uma mensagem que explica como enviar em JPG.

### Feito
- **Serviço único** `backend/core/midia.py` → `midia.limpar(arquivo, "imagem"|"video")`, chamado depois da validação de tipo e tamanho e **antes de salvar**, nos três pontos. Não há lógica duplicada por app.
- **Imagens (Pillow):** `ImageOps.exif_transpose` primeiro; depois os pixels são copiados para uma imagem nova, sem EXIF, XMP, IPTC, comentários nem chunks de texto/eXIf. O perfil ICC é mantido. JPEG qualidade 90; PNG sem `pnginfo`; WebP sem exif/xmp.
- **Vídeos (ffmpeg 6.1.1, confirmado com `ffmpeg -version`):** `-map 0:v -map 0:a? -c copy -map_metadata -1` (globais e de cada stream), sem capítulos, `+bitexact`, sem reencodar. Trilhas de dados não são copiadas (a trilha "mebx" do iPhone pode levar GPS). O `ffprobe` confere: se sobrar `location`/`ISO6709`/`gps*`, o envio é rejeitado (até em desenvolvimento).
- **`EXIGIR_LIMPEZA_VIDEO`** em `settings.py`: padrão `not DEBUG` (True em produção). Sem ffmpeg ou com falha: True → recusa com "Não conseguimos preparar o vídeo agora…"; False → aceita com aviso no log `audota.midia`. Em `backend/.env.example` está como `False`.
- **Nome aleatório:** já existia (`caminho_aleatorio` = UUID + extensão). Agora tem teste, e a foto de cão passou a usar a validação completa (o serializer usa `FileField` para a mensagem do HEIC aparecer).
- **Comando** `manage.py limpar_metadados_midia [--dry-run]`: percorre fotos de cães, fotos de denúncia e mídias do acompanhamento. Regrava os que têm metadados com um nome aleatório novo, atualiza o registro (e o `tamanho_bytes`) e remove o arquivo antigo do armazenamento de mídia.
- `fab.video()` dos testes passou a gerar um vídeo real com ffmpeg (quando instalado), para a limpeza rodar de verdade nos testes de acompanhamento.

**Testes** (`core/test_midia.py`, 16 testes): JPEG com GPS sai sem GPS/EXIF/comentário; orientação 6 sai girada certo (tamanho e lado da cor conferidos); PNG com texto/XMP/EXIF sai limpo (e mantém transparência); WebP limpo; ICC mantido; HEIC recusado com mensagem; vídeo MOV e MP4 com `location` + `ISO6709` saem sem as tags; WebM; localização que sobra é rejeitada; `EXIGIR_LIMPEZA_VIDEO=True` + ffmpeg indisponível (mock) → recusa; False → aceita com aviso; ffmpeg falhando com True → recusa; os **três pontos de entrada** chamam a limpeza e salvam com nome UUID sem metadados; o comando com `--dry-run` não altera nada e sem ele limpa.

**Docs:** 06-lgpd (a medida, e saiu das pendências jurídicas), 07-setup (ffmpeg como dependência inclusive em produção; pillow-heif **não** é dependência porque HEIC segue recusado), 01 (T27), PENDENCIAS (saiu P21; entraram P29, P36 e P37).

### Resultado do `limpar_metadados_midia` no banco de desenvolvimento
```
$ manage.py limpar_metadados_midia --dry-run
  [caes] #1 … #12 caes/<uuid>.jpg: sem metadados
  [denuncias] #1 denuncias/4d3be64f0322431faf73b202b7448419.png: sem metadados
  [denuncias] #2 denuncias/514b23c330214d6fa658593fd683142d.jpg: sem metadados
SIMULAÇÃO (--dry-run): nada foi alterado. Analisados: 14 · com metadados: 0 · seriam limpos: 0 · já limpos: 14 · arquivo ausente: 0 · falhas: 0

$ manage.py limpar_metadados_midia
Analisados: 14 · com metadados: 0 · limpos: 0 · já limpos: 14 · arquivo ausente: 0 · falhas: 0
```
As 14 imagens do seed não tinham metadados, e não há vídeos no banco de desenvolvimento. O caminho "limpa de verdade" está coberto pelo teste `ComandoLimparMetadadosTests`.

### Como testar clicando
1. Pegue uma foto de celular com localização (no celular, confira em "Informações" que aparece o mapa).
2. Como `ong@audota.local`: editar um cão → enviar a foto. Como `cidadao@audota.local`: **Nova denúncia** com a foto; e em Minha conta → acompanhamento do Bisteca (1º mês, atrasado), enviar a foto e um vídeo do celular.
3. Baixe o arquivo salvo (foto do cão em `/media/caes/…`; as privadas pelo link da tela) e confira com `exiftool arquivo.jpg` (ou `ffprobe -show_entries format_tags:stream_tags video.mov`): sem GPS nem localização, e o nome é um UUID.
4. Tente uma foto `.heic`: aparece a mensagem pedindo JPG.

## Decisões que tomei sozinho
1. **Alterações não commitadas no início da noite 2:** a mensagem chegou enquanto eu já fazia a Tarefa 1, que tinha sido pedida antes com as mesmas especificações. As únicas alterações abertas na `dev` eram dessa tarefa. Segui em vez de parar, porque parar deixaria o mesmo trabalho pela metade.
2. **ONG de outro cão recebe 404**, não 403: é a regra do projeto (objeto de outra pessoa não confirma existência).
3. **Novo aceite do termo** por endpoint próprio (`aceitar-termo/`) e contexto de consentimento novo (`reaceite`); o contexto antigo `conclusao` ficou para os registros existentes.
4. **A ONG pode recusar um pedido em espera** e o cidadão pode desistir dele; pedido em espera **não** pode ser aprovado (409) enquanto houver um aprovado.
5. **E-mails** ao entrar e ao sair da espera (o envio de e-mail a cada decisão já era regra).
6. **Migration preenche `data_entrega`** das adoções já concluídas com o dia de `concluido_em`, para os marcos antigos continuarem coerentes.
7. **HEIC continua recusado** (era a opção mais simples e reversível); `pillow-heif` não foi adicionado (P29).
8. **`MAX_IMAGE_PIXELS`:** não existia no projeto; mantive o padrão do Pillow (P36).
9. **Imagens animadas** ficam só com o primeiro quadro, e WebP é regravado com perda (qualidade 90) (P37).
10. **Vídeo com localização que sobrou é recusado também em desenvolvimento**: o texto pedia "se sobrou, rejeite" sem exceção.
11. **Só vídeo e áudio são copiados** do vídeo original (trilhas de dados e legendas são descartadas), porque podem conter GPS.

## Estado do git (antes do commit deste relatório)
```
$ git log --oneline -5
a51a095 fix(lgpd): remove metadados de localização de fotos e vídeos
2a1674b fix(adocao): conclusão pela ONG e pedidos concorrentes em espera
f6d90b3 feat(frontend): integração com a API via VITE_DATA_SOURCE
958e6a6 feat(backend): API Django do piloto (contas, cães, adoção, acompanhamento, denúncias)
94201bf docs: documentação do piloto (visão, requisitos, modelo de dados, API, fluxos, LGPD)

$ git status
No ramo dev
Seu ramo está à frente de 'origin/dev' por 2 commits.
Arquivos não monitorados: docs/RELATORIO-NOITE-2.md   (este relatório, commitado em seguida)
```

## Lembrete
O **push para `origin/dev` é feito pelo dono do projeto**: `git push origin dev`. Nada foi enviado. A `main` não foi tocada.
