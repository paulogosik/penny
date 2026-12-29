# PennyBot — painel

Painel web do PennyBot: a pessoa entra com o telefone, recebe um código no Telegram e vê o resumo do mês. Site estático em React que só conversa com o backend.

![Dashboard do mês, com dados fictícios](./docs/dashboard.jpg)

## O que já tem

- **Login sem senha:** telefone → código de 6 dígitos no Telegram → sessão de 30 dias em cookie.
- **Dashboard do mês:** gastos, renda e saldo; gastos por categoria; orçamentos; faturas dos cartões. Dá para navegar por meses passados e futuros.
- Temas claro e escuro (segue o sistema) e layout para celular.

Ainda não dá para editar nada por aqui: gastos, categorias e o resto vêm nas próximas etapas.

## Executar em desenvolvimento

O backend precisa estar rodando em `http://localhost:8080` (ver o [README principal](../README.md)).

```bash
npm install
npm run dev   # http://localhost:5173
```

Para usar outro backend, defina `BACKEND_URL`: `BACKEND_URL=http://localhost:9090 npm run dev`.

> **Safari:** o cookie de sessão é `Secure`, e o Safari pode recusá-lo em `http://localhost`. Nesse caso, use `PANEL_COOKIE_SECURE=false` no `backend/.env`. O Chrome aceita sem mudar nada.

## Testes

```bash
npm test
```

Vitest + Testing Library, sem rede: o `BackendFalso` faz o papel da API nos testes de tela, e o teste do proxy sobe o Vite de verdade na frente de um servidor HTTP local.

## Build de produção

```bash
npm run build   # confere os tipos e gera dist/
```

No Docker, o `Dockerfile` gera o `dist/` e serve com nginx na porta 8080. No `compose.yaml` da raiz, o painel fica em `http://localhost:8081`, só para a própria máquina.

## O proxy de `/api`

O painel e a API ficam no mesmo endereço, e um proxy repassa só `/api/` ao backend: o Vite no desenvolvimento (`vite.config.ts`) e o nginx em produção (`nginx/default.conf.template`).

**Os dois removem o cabeçalho `X-Telegram-User-Id`.** É com ele que o bot diz quem é a pessoa, sem prova de origem: se o proxy deixasse passar, qualquer visitante entraria na conta de outro sem login. Ao mexer no proxy, mantenha essa regra; os testes e o CI conferem.

## Estrutura

```
src/
├── main.tsx             # entrypoint
├── App.tsx              # decide entre carregando, erro, login e dashboard
├── api/
│   ├── client.ts        # único ponto de contato com o backend (ApiError com status e code)
│   └── types.ts         # contrato de resposta do backend
├── login/               # etapa do telefone, etapa do código e botão de reenviar
├── dashboard/           # navegação de mês, totais, categorias, orçamentos e faturas
├── components/          # marca, carregando e falha com "Tentar de novo"
├── lib/                 # telefone em E.164 e formatação de dinheiro, datas e meses
└── styles.css           # cores dos dois temas e layout
```
