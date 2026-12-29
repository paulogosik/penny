# PennyBot — painel

Painel web do PennyBot: a pessoa entra com o telefone, recebe um código no Telegram, vê o resumo do mês e cuida de gastos, rendas, cartões, recorrentes e metas. Site estático em React que só conversa com o backend.

![Abertura do resumo do mês, com dados fictícios](./docs/abertura.webp)

![Resumo completo, com dados fictícios](./docs/resumo.webp)

## O que já tem

- **Login sem senha:** telefone → código de 6 dígitos no Telegram → sessão de 30 dias em cookie.
- **Resumo do mês:** quanto saiu e o ritmo contra o mês anterior, renda e saldo; as categorias como moedas em um cofre (dá para arrastar, e clicar abre os gastos); orçamentos como líquido; faturas dos cartões; e o que entrou e saiu nos últimos seis meses. Dá para navegar por meses passados e futuros.
- **Gastos:** lista do mês com filtro por categoria e cartão, edição e exclusão. Em compra parcelada, excluir remove todas as parcelas.
- **Novo gasto:** à vista ou parcelado no cartão. Em compra parcelada, o valor digitado é o total.
- **Rendas:** lista do mês, com criação, edição e exclusão.
- **Cartões e faturas:** cadastro dos cartões e a fatura de cada mês.
- **Parcelamentos:** cada compra com o valor e a fatura de cada parcela.
- **Recorrentes:** gastos e rendas que entram sozinhos todo mês; dá para pausar.
- **Metas:** quanto já foi guardado e quanto falta.
- **Categorias:** de gasto (com orçamento do mês) e de renda. O que já foi lançado continua com a categoria removida.
- Layout para celular, com o menu embaixo da tela.

## Identidade visual

O Penny é o robô da logo, recortado em camadas: o corpo, a moeda e o rosto, que é desenhado por cima. Os olhos seguem o mouse, o humor muda com o mês e, quando algo é salvo, ele engole uma moeda.

A tela escura do rosto virou a superfície dos gráficos, e três objetos se repetem nas telas: moeda, líquido e cartão. As cores ficam em `src/styles/base.css`: branco azulado de fundo, azul como cor da marca, laranja para a ação principal e o que merece atenção, coral só para o que estourou.

Regras para mexer:

- Nenhum conteúdo depende de animação para aparecer. Quem pede "reduzir movimento" no sistema vê tudo parado e completo.
- Todo gráfico tem o mesmo dado em texto, na tela ou para leitores de tela.
- Texto sobre laranja usa a tinta escura; branco não tem contraste suficiente.
- Fontes e imagens vêm do próprio site: a política de segurança do nginx bloqueia o resto.

| Cartões | Metas |
|---------|-------|
| ![Cartões, com dados fictícios](./docs/cartoes.webp) | ![Metas, com dados fictícios](./docs/metas.webp) |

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
├── App.tsx              # decide entre carregando, erro, login e páginas
├── session.ts           # pessoa logada e aviso de sessão vencida
├── api/
│   ├── client.ts        # único ponto de contato com o backend (ApiError com status e code)
│   └── types.ts         # contrato de resposta do backend
├── penny/               # o mascote: corpo, moeda, rosto, olhar e piscada
├── login/               # etapa do telefone, etapa do código e botão de reenviar
├── dashboard/           # visor, ritmo do mês, cofre de moedas, orçamentos, faturas e seis meses
├── expenses/            # lista, filtros, paginação, edição e exclusão de gastos
├── incomes/  cards/  installments/  recurring/  goals/  categories/   # uma pasta por assunto
├── components/          # barra lateral e menu, líquido, moeda e cartão, diálogos, listas, navegação de mês, campos, avisos, carregando e falha
├── lib/                 # carregamento de dados, ações de tela, validação, telefone, dinheiro, datas, física das moedas, ritmo e humor
└── styles/              # cores, controles, estrutura, listas e diálogos; o CSS de uma tela só fica na pasta dela
```
