# Audota

> Conheça antes de adotar. Adote com segurança.

Protótipo do **Audota**, o "RH dos cães": app público e gratuito de adoção responsável para os 9 municípios da Quarta Colônia (RS). Projeto final "App do Bem", disciplina FOIL IV, AMF.

**Todos os dados são fictícios.**

## Rodar

```bash
npm install
npm run dev      # desenvolvimento
npm run build    # gera dist/ (estático, funciona em qualquer hospedagem)
```

## Perfis de demonstração

Em **Entrar**, um clique para cada papel:

| Papel | O que vê |
|---|---|
| Visitante | Vitrine, ficha pública, denúncia, acompanhar protocolo |
| Adotante | + pedido de adoção (verificação gov.br simulada + termo) |
| Instituição | Painel com alertas automáticos, pedidos (aprovar/recusar), dados internos da ficha (LGPD), relatórios |
| Fiscal | Fila de denúncias por município, atualização de andamento, relatórios |

"Restaurar dados da demonstração" (barra do topo) volta tudo ao estado inicial.

## Arquitetura

```
src/
  domain/types.ts        modelo de domínio (contrato da futura API)
  lib/regras.ts          regras puras: status de vacinas, alertas, dicas por raça, protocolos
  data/repositories.ts   INTERFACES dos repositórios
  data/local.ts          implementação localStorage (demo)
  data/index.ts          ponto único de troca da implementação
  auth/sessao.tsx        sessão por papel (demo)
  pages/                 telas
  components/            layout, cards, mascote, retrato ilustrado
```

As telas dependem só das interfaces em `data/repositories.ts`. Para ligar num backend (Django REST), basta criar `data/http.ts` com as mesmas interfaces e trocar os exports em `data/index.ts`.

## Stack

React 19 · TypeScript · Vite · Tailwind CSS 4 · React Router (HashRouter) · lucide-react
