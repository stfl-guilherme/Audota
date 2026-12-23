# 06 · LGPD — mapeamento de dados pessoais

> **RASCUNHO.** Este documento foi escrito pela equipe técnica para organizar o tratamento de dados do piloto. **Não substitui a análise de um advogado** nem o parecer do encarregado (DPO) das controladoras. Prazos de retenção são **propostas** a validar.

## Papéis (art. 5º, VI e VII)

| Agente | Papel | Sobre quais dados |
|---|---|---|
| **ONG parceira** | Controladora | Cadastro dos cães (inclusive dados de quem resgatou/entregou o animal), pedidos de adoção dos seus cães, acompanhamento pós-adoção |
| **Prefeitura de São João do Polêsine** | Controladora | Denúncias, identidade dos denunciantes, histórico de fiscalização |
| **Equipe Audota** | Operadora | Opera a plataforma em nome das duas controladoras; mantém contas, infraestrutura, backups e o Django Admin |

Recomendação: firmar **contrato de operação de dados** (ou termo de cooperação) da equipe com a ONG e com a prefeitura, e definir o **encarregado** de cada controladora.

## Inventário

| Dado | Titular | Finalidade | Base legal provável | Quem acessa | Retenção proposta |
|---|---|---|---|---|---|
| Nome, e-mail, senha (hash), telefone | Cidadão | Conta, login, contato sobre adoção/denúncia | Execução de procedimentos a pedido do titular (art. 7º, V) | Próprio titular; ONG (só de quem pediu adoção dos seus cães); fiscal (só de quem denunciou no seu município) | Enquanto a conta existir; após exclusão, anonimização em até 30 dias, salvo registros abaixo |
| CPF | Cidadão | Verificação de identidade (evitar contas falsas e denúncias falsas) | Art. 7º, V; para denúncias, também cumprimento de obrigação/execução de política pública pela prefeitura (art. 7º, III) | Ninguém em claro, **exceto o fiscal** na tela da denúncia; demais veem mascarado | Igual à conta; nas denúncias, igual à denúncia |
| Consentimentos (documento, versão, data, IP) | Cidadão | Prova de aceite dos termos | Art. 7º, I e art. 8º | Equipe (Admin) | 5 anos após o fim da relação |
| Pedido de adoção (moradia, imóvel, quintal, outros animais, motivo, município) | Cidadão | Avaliar a adoção responsável | Art. 7º, V | Adotante; ONG dona do cão | Recusados/cancelados: 1 ano. Concluídos: até 1 ano após o último marco + 5 anos |
| Fotos e vídeos de acompanhamento | Adotante (e família que aparecer) | Comprovar o bem-estar do animal (termo de adoção) | Art. 7º, V | Adotante; ONG dona do cão. **Armazenamento privado** | Até 2 anos após o último marco |
| Denúncia (descrição, endereço, coordenadas, fotos) | Denunciante e terceiros (denunciado, vizinhos) | Fiscalização de maus-tratos | Execução de políticas públicas (art. 7º, III) / obrigação legal (art. 7º, II) | Denunciante (a própria); fiscal do município. **Armazenamento privado** | Prazo da tabela de temporalidade do município; proposta: 5 anos após o encerramento |
| Identidade do denunciante | Denunciante | Coibir denúncia falsa; contato da fiscalização | Art. 7º, III | **Somente fiscal** do município; cada acesso é registrado | Igual à denúncia |
| Log de acesso à identidade (quem, quando, IP) | Fiscal | Auditoria e prestação de contas | Legítimo interesse/obrigação (art. 7º, II e IX) | Equipe (Admin, somente leitura) | 5 anos |
| Dados internos do cão: local encontrado, quem resgatou, contato, observações | Terceiros (quem resgatou/entregou, tutor anterior) | Gestão do animal pela ONG | Legítimo interesse da ONG (art. 7º, IX) | Somente membros da ONG dona do cão | Enquanto o cão estiver sob a ONG + 2 anos |
| Logs técnicos (IP, data/hora de acesso) | Todos | Segurança | Marco Civil (art. 15) | Equipe | 6 meses |

## Medidas técnicas já implementadas

- Senhas com hash (PBKDF2 do Django); sessão em cookie `HttpOnly`; CSRF obrigatório.
- CPF mascarado em toda a interface e no Admin; exibido completo apenas ao fiscal na denúncia.
- Identidade do denunciante fora das listas e do Admin; cada visualização gera `AcessoDadosDenunciante`, que não pode ser editado nem apagado pelo Admin (e a FK `PROTECT` impede que some apagando a denúncia ou a conta).
- Fotos de denúncia e acompanhamento em armazenamento **privado**, servidas só por endpoint com verificação de permissão.
- Serializer público dos cães com lista fechada de campos + teste automatizado.
- Objetos de outra pessoa respondem 404 (não confirmam existência).
- Consentimento versionado: grava qual versão de cada documento a pessoa aceitou.
- **Metadados de localização removidos de toda foto e vídeo** antes de salvar (`backend/core/midia.py`), nos três pontos de upload (foto de cão, fotos de denúncia, mídias do acompanhamento). Motivo: a foto do acompanhamento revelaria onde a família mora e a da denúncia, onde o denunciante estava.
  - Fotos (Pillow): a orientação do EXIF é aplicada nos pixels e a imagem é regravada **sem EXIF (inclusive GPS), XMP, IPTC, comentários nem chunks de texto**; só o perfil de cor ICC fica. JPEG qualidade 90; PNG e WebP sem metadados. HEIC/HEIF é recusado com mensagem explicando como enviar em JPG.
  - Vídeos (ffmpeg): os streams de vídeo e áudio são copiados sem reencodar e os metadados globais e de cada stream são descartados (inclusive `location` e `com.apple.quicktime.location.ISO6709`); trilhas de dados (ex.: a trilha de metadados do iPhone) não são copiadas. O `ffprobe` confere o resultado: se sobrar tag de localização, o envio é recusado. Em produção (`EXIGIR_LIMPEZA_VIDEO=True`, padrão com `DEBUG=False`) vídeo que não puder ser limpo é recusado; em desenvolvimento é aceito com aviso no log.
  - Todo arquivo é salvo com nome aleatório (UUID), sem o nome original (que pode conter dados pessoais).
  - Arquivos antigos: comando `manage.py limpar_metadados_midia` (com `--dry-run`).

## Pendências jurídicas (a validar com advogado/DPO)

1. Base legal exata da coleta de CPF para denúncia e do compartilhamento da identidade com a prefeitura.
2. Tabela de temporalidade do município para denúncias.
3. Fluxo de atendimento aos direitos do titular (acesso, correção, exclusão, portabilidade) — no piloto, por e-mail à equipe, que executa via Admin.
4. Política de backup e onde os dados ficam hospedados (ainda não há servidor de produção).
5. Imagens de terceiros em fotos/vídeos (familiares, vizinhos) enviadas pelo adotante ou denunciante.
