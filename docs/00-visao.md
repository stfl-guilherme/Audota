# 00 · Visão do sistema

> Audota, o "RH dos cães": plataforma pública e gratuita de adoção responsável de cães da Quarta Colônia (RS).
> Este documento descreve o **piloto real** que vai substituir o protótipo somente-frontend.

## Objetivo

Colocar em uso, por cerca de 6 meses, um sistema real em que:

1. **Uma ONG de São João do Polêsine** cadastra e cuida da ficha completa dos seus cães (saúde, vacinas, comportamento, história) e analisa os pedidos de adoção.
2. **Cidadãos** conhecem os cães, pedem adoção e, depois de adotar, enviam fotos e vídeos de acompanhamento em três marcos (1º mês, 6º mês e 1 ano).
3. **A prefeitura** recebe denúncias de maus-tratos e abandono, sempre identificadas, com foto e localização, e informa o andamento ao denunciante.

O piloto precisa responder a uma pergunta prática: *o fluxo adoção → acompanhamento funciona no dia a dia de uma ONG pequena, e o canal de denúncias identificado é útil para a fiscalização?*

## Atores

| Ator | Como entra | O que faz |
|---|---|---|
| **Visitante** | Sem login | Vê a vitrine e a ficha pública dos cães. Lê como funciona, termos e privacidade. |
| **Cidadão** | Conta própria: e-mail confirmado + CPF válido + telefone | Pede adoção (aceitando o Termo de Adoção), envia o acompanhamento pós-adoção, faz denúncias e acompanha o status delas. Uma única conta serve para adoção e denúncia. |
| **Instituição (ONG)** | Conta criada pela equipe Audota e vinculada à ONG | Cadastra e edita cães (com fotos), registra vacinas, vermífugo e castração, analisa pedidos, acompanha os marcos pós-adoção. Todos os membros da ONG têm a **mesma** permissão; o número de membros é livre. |
| **Fiscal** | Conta criada pela equipe Audota e vinculada a um município | Recebe as denúncias do seu município, vê a identidade do denunciante (com registro em log de auditoria) e atualiza o status. |
| **Administração (equipe Audota)** | Django Admin (`/admin/`) | Cria contas de ONG e fiscal, ativa municípios, corrige dados. Atua como **operadora** dos dados pessoais (ver `06-lgpd.md`). |

## Escopo do piloto

- 9 municípios da Quarta Colônia modelados; **somente São João do Polêsine ativo**. A interface lista só municípios ativos.
- Uma única ONG cadastrada (o modelo já aceita várias).
- Fluxo de adoção: pedido → em análise → aprovado/recusado → adoção concluída pela ONG na entrega do cão. Pedidos concorrentes ficam em espera. Sem taxa, sem visita domiciliar.
- Acompanhamento pós-adoção **obrigatório**: três marcos gerados automaticamente na conclusão, com envio de fotos e vídeos pelo adotante, painel da ONG com pendentes/entregues/atrasados e lembretes por e-mail.
- Denúncias **nunca anônimas**: exigem login de cidadão, foto e localização, geram protocolo; identidade visível só ao fiscal, com log de quem viu.
- Consentimentos versionados (Termos de Uso, Política de Privacidade, Termo de Adoção).
- Backend Django + Django REST Framework + PostgreSQL; frontend React atual consumindo a API.

## Fora do piloto (não implementar)

- Login gov.br (o modelo de usuário já tem `nivel_verificacao` e `provedor_identidade` para recebê-lo depois).
- Rede social, chat, comentários.
- Pagamentos, doações on-line, taxa de adoção.
- Visita domiciliar.
- Aplicativo nativo; notificações push; SMS.
- Cadastro de instituições pelo próprio site (no piloto, só a equipe cria).
- Devolução de animal adotado pelo sistema (tratada manualmente pela equipe via Admin; ver `PENDENCIAS.md`).

## Princípios

1. **Dados internos nunca vão para o público.** A vitrine usa uma lista fechada de campos; a origem do animal e o contato de quem resgatou só aparecem para a ONG dona do cão.
2. **Menor privilégio.** Cada ator só vê o que precisa: a ONG não sabe quem denunciou; um cidadão não vê o pedido nem a denúncia de outro.
3. **Tudo que é sensível deixa rastro.** Ver a identidade de um denunciante gera registro de auditoria.
4. **O protótipo continua vivo.** O modo `local` (localStorage) segue funcionando para demonstrações; o modo `api` é o sistema real.
