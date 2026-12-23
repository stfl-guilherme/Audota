# Pendências e dúvidas para o cliente

Cada item tem a **opção provisória** que foi implementada (sempre a mais simples e fácil de desfazer). Nada aqui bloqueia o piloto, mas tudo precisa de resposta.

## Configuração a confirmar

| # | Item | Valor atual | Onde mudar |
|---|---|---|---|
| P01 | Limite de upload de **imagem** | 10 MB | `AUDOTA_UPLOAD_MAX_IMAGEM_MB` no `backend/.env` |
| P02 | Limite de upload de **vídeo** | 50 MB | `AUDOTA_UPLOAD_MAX_VIDEO_MB` no `backend/.env` |
| P03 | Janela do acompanhamento: envio liberado X dias **antes** da data prevista | 7 dias | `AUDOTA_ACOMPANHAMENTO_ANTECEDENCIA_DIAS` |
| P04 | Tolerância: marco vira **atrasado** X dias **depois** da data prevista | 7 dias | `AUDOTA_ACOMPANHAMENTO_TOLERANCIA_DIAS` |
| P05 | Validade do link de confirmação de e-mail | 3 dias | `AUDOTA_CONFIRMACAO_EMAIL_DIAS` |
| P06 | Formatos aceitos | Imagem: JPEG, PNG, WebP. Vídeo: MP4, MOV, WebM | `core/arquivos.py` |

## Dúvidas de negócio

| # | Dúvida | Escolha provisória |
|---|---|---|
| P12 | Adotante precisa morar em município **ativo**? Hoje a interface só lista São João do Polêsine. | Sim (regra "a interface lista apenas os municípios ativos"). Pessoas de cidades vizinhas não conseguem pedir. Se quiserem, basta permitir todos os 9 municípios no campo "onde você mora". |
| P13 | Uma pessoa que é **membro da ONG** e quer adotar ou denunciar como cidadã | Precisa de outra conta (com outro e-mail). Um papel por conta. |
| P14 | **Devolução** de cão adotado | Fora do piloto: feita pela equipe no Admin (mudar a situação do cão e anotar na linha do tempo). |
| P15 | A equipe Audota (Admin) pode ver a identidade do denunciante? | **Não** pela tela de denúncias do Admin. Tecnicamente quem tem acesso ao banco vê; isso precisa estar no contrato de operação. |
| P16 | O fiscal pode reabrir/voltar status de uma denúncia livremente? | Sim, qualquer status (como no protótipo), sempre com histórico. |
| P17 | Status "arquivada" para denúncia improcedente/falsa | Criado. Confirmar o nome com a prefeitura. |
| P18 | Nota do fiscal no histórico é **sempre** visível ao denunciante | Sim. Se a prefeitura quiser notas internas, criar campo separado. |
| P19 | Fiscal de **outros municípios** / fiscal que atende mais de um município | Um município por fiscal. |
| P20 | Notificar o adotante por e-mail quando a ONG decide | Implementado (console no desenvolvimento). |
| P22 | Nome e dados reais da ONG | O seed usa uma ONG **fictícia** ("ONG Patas do Polêsine (exemplo)"). |
| P23 | O denunciante pode anexar **vídeo**? | Só fotos no piloto (o protótipo aceitava vídeo, mas a regra pede foto). |
| P24 | Precisão da localização da denúncia | O navegador pede a localização (GPS); se o cidadão negar, pode clicar para preencher manualmente latitude/longitude. Avaliar mapa para escolher o ponto. |
| P25 | Textos de Termos de Uso, Política de Privacidade e Termo de Adoção | Rascunhos técnicos, marcados como RASCUNHO. Precisam de revisão jurídica. |
| P26 | Limites contra abuso: até 5 fotos e 10 denúncias por hora por conta; até 10 arquivos por envio de acompanhamento | Valores escolhidos sem dado real. Ajustar com a prefeitura/ONG. |
| P27 | Como a ONG cobra a família com acompanhamento atrasado | Pelo contato do pedido (tela Pedidos, filtro "Concluídos"). Não há mensagem dentro do app. |
| P28 | Painel da ONG no modo api: alertas de vacina, vermífugo e castração | Calculados no navegador com as regras do protótipo (`src/lib/regras.ts`) sobre os dados reais. Os do pós-adoção vêm dos marcos reais. |
| P29 | Fotos **HEIC/HEIF** (padrão do iPhone) | Recusadas com mensagem pedindo JPG (já eram recusadas). Se a ONG/famílias reclamarem, aceitar convertendo para JPEG com `pillow-heif` (o ponto único é `core/midia.py`). |

## Técnicas / ambiente

| # | Item | Situação |
|---|---|---|
| P30 | Hospedagem de produção, domínio, HTTPS, e-mail SMTP, backup | Não definidos (fora do escopo desta noite). |
| P31 | Armazenamento S3 ou similar | Abstração pronta (`STORAGES`), não configurado. |
| P32 | Relatórios do protótipo usavam série histórica fictícia | No modo `api`, só adoções reais concluídas no sistema. |
| P33 | Teste visual no navegador | **Não feito** nesta noite: a extensão de navegador não estava conectada. Telas validadas por build/lint/tipos e chamadas reais à API pelo proxy do Vite. Fazer um passeio pelas telas antes de mostrar ao cliente. |
| P34 | Banco de desenvolvimento com dados de teste | O teste de ponta a ponta criou a denúncia `DEN-2026-0002` (de `cidadao2@`) e 1 registro de acesso do fiscal. Para zerar: apagar o volume do Postgres (`docker compose down -v`) e rodar `migrate` + `seed_dev`. |
| P36 | Limite de pixels das imagens | Não havia `MAX_IMAGE_PIXELS` configurado no projeto: vale o padrão do Pillow (erro acima de ~179 milhões de pixels, "bomba de descompressão"). Mantido. Se quiser um limite menor, definir `Image.MAX_IMAGE_PIXELS` em `core/midia.py`. |
| P37 | Imagens animadas (PNG/WebP animados) | A limpeza grava só o primeiro quadro. WebP é regravado com perda (qualidade 90). |
| P35 | Avisos de lint antigos | `npm run lint` mostra 2 avisos que já existiam (`Relatorios.tsx` e `PERFIS_DEMO` em `sessao.tsx`). Não afetam o funcionamento. |
