# PennyBot — contexto para o Claude Code

> Leia também o **[`MEMORY.md`](./MEMORY.md)**: diário do projeto (o que cada PR fez, problemas encontrados, pendências e decisões em aberto). Este arquivo guarda o que é **permanente**; o `MEMORY.md` guarda o **histórico e o momento atual**.

## O que é o projeto

**PennyBot** é um assistente de finanças pessoais organizado como **monorepo**, com três partes:

- **`bot/`** — Bot do Telegram (Node.js) onde o usuário registra gastos (texto ou foto).
- **`backend/`** — API REST em Java (Spring Boot) responsável pela IA, persistência e regras de negócio.
- **`panel/`** — Painel web (React + Vite + TypeScript): todas as funcionalidades planejadas prontas (login, resumo, gastos, rendas, cartões, faturas, parcelamentos, recorrentes, metas e categorias), com identidade visual própria em volta do mascote.

## Visão do produto

1. O usuário envia ao bot uma **foto de recibo ou uma descrição de gasto** pelo Telegram.
2. O bot repassa ao **backend**, que usa IA para classificar o gasto e o persiste.
3. O **painel admin** permite:
   - Cadastrar e editar categorias de gasto e de renda.
   - Cadastrar renda mensal e gastos fixos recorrentes.
   - Cadastrar cartões de crédito e acompanhar faturas e parcelamentos.
   - Definir orçamento por categoria e metas de economia.
   - Visualizar dashboards e gráficos de gastos.
   - Editar ou excluir lançamentos cadastrados.

O **diferencial principal** é a IA para categorização automática de gastos — as categorias são gerenciadas pelo próprio usuário no painel.

## Estado atual (dezembro 2026)

### `backend/` — pronto para o bot e para o painel
- Stack: **Java 21 (target) + Spring Boot 3.5.16 + Maven**, Spring Web, Spring Data JPA, Flyway, Bean Validation, Actuator.
- Banco: **PostgreSQL no Supabase** (Session pooler), schema versionado com **Flyway** (`V1` schema inicial, `V2` controle de geração dos recorrentes, `V3` telefone do usuário, `V4` login do painel) e **RLS ligado em todas as tabelas**.
- **Telefone obrigatório** para registrar gastos (`PUT /api/me/phone`; sem número, as rotas de gasto do bot respondem `PHONE_NUMBER_REQUIRED`).
- API completa para o bot (cadastro no `/start`, mensagem de texto — gasto ou cadastro de cartão — e gasto por foto) e para o painel (CRUD de categorias, gastos, rendas, cartões, parcelamentos, recorrências, metas, fatura do cartão e dashboard). Ver tabela de endpoints abaixo.
- **Login do painel** sem senha: código de 6 dígitos pelo Telegram e sessão de 30 dias em cookie (`/api/auth/*`).
- IA: Gemini **`gemini-flash-lite-latest`**, com categorias e cartões do próprio usuário, data no fuso do usuário, detecção de parcelas e cartão, reconhecimento de cadastro de cartão no texto, e nova tentativa automática em erros temporários (429/5xx).
- Gastos fixos e renda mensal são **gerados automaticamente** (agendador de hora em hora + na subida da aplicação).
- **181 testes** automatizados (`./mvnw test`), incluindo integração contra PostgreSQL real via Testcontainers e uma suíte de segurança: isolamento entre usuários em todos os recursos, validação de entradas, formato de erro, saída da IA, RLS, Actuator, CORS, chave do Gemini e login do painel.

### `bot/` — integrado ao backend
- Stack: **Node.js + TypeScript** (ESM), **grammy** v1.41.1, **dotenv**.
- `npm run dev` (ts-node) para desenvolvimento; `npm run build` + `npm start` (ou Docker) para produção.
- **Conversa livre, sem árvore de comandos:** o único comando é o `/start` (enviado pelo botão Iniciar do Telegram); depois disso a pessoa só manda texto ou foto.
- Fluxo: `/start` cadastra a conta e pede o telefone com o botão nativo de compartilhar contato → número salvo → gastos por texto e foto, com resposta formatada (categoria, valor em R$, data, cartão/fatura, parcelas), e cadastro de cartão por frase livre ("meu cartão Nubank fecha dia 3 e vence dia 10").
- Cada código de erro do backend vira uma mensagem amigável; `PHONE_NUMBER_REQUIRED` e `USER_NOT_REGISTERED` retomam o cadastro automaticamente.
- **Só responde em conversa privada**; em grupos fica em silêncio.
- **49 testes** com o `node:test` (`npm test`), sem rede: Telegram e backend falsos.

### `panel/` — funcionalidades completas, com identidade própria
- Stack: **React 19 + Vite 8 + TypeScript** (ESM), **react-router** (modo declarativo) e **motion** (animação), sem biblioteca de estado, de componentes ou de gráficos. Site estático servido por **nginx**, que também faz o proxy de `/api`.
- **Login:** telefone (Brasil por padrão, `+` para outros países) → código do Telegram → dashboard. Reenvio liberado após 60 s; "Já tenho um código" para quem recarregou a página.
- **Dashboard:** o "visor" (gastos em número grande, ritmo do mês contra o anterior, renda, saldo e a frase do Penny), cofre de moedas por categoria, orçamentos como líquido, faturas como cartões e seis meses de entrou e saiu (sem nenhum orçamento, o histórico ocupa o lugar deles, ao lado das faturas). Navegação por mês e celular.
- **Gastos (`/gastos`):** lista do mês com filtros de categoria e cartão e paginação, tudo no endereço; editar e excluir em diálogo. Parcela não se edita; excluir remove o parcelamento inteiro.
- **Novo gasto:** com 1 parcela cria um gasto; de 2 a 99, um parcelamento (o valor digitado é o total, e precisa de cartão).
- **Rendas (`/rendas`)**, **Cartões (`/cartoes`)** com a fatura de cada mês (`/cartoes/<id>`), **Parcelamentos (`/parcelamentos`)**, **Recorrentes (`/recorrentes`)**, com gastos e rendas fixos, e **Metas (`/metas`)**.
- **Categorias (`/categorias`):** de gasto (com orçamento) e de renda.
- **Identidade visual (dez/2026):** branco azulado, azul e laranja vivo, tirados da logo do robô. O Penny é um personagem vivo: olhos seguem o mouse, pisca, muda de humor e engole uma moeda quando algo é salvo. Ver "Identidade visual do painel" em Decisões.
- Ainda não há: cor das categorias (guardada, sem tela), restaurar item removido (a API não tem) e editar compra pela fatura.
- **670 testes** com Vitest + Testing Library (`npm test`), sem rede externa.

### Infra
- **Docker:** um `Dockerfile` multi-stage por serviço (`bot/`, `backend/`, `panel/`) e `compose.yaml` na raiz orquestrando tudo (`docker compose up --build`). O backend é publicado só em `127.0.0.1:8080` e o painel só em `127.0.0.1:8081`.
- **CI:** GitHub Actions (`.github/workflows/ci.yml`) em todo PR e push na `main`, com os jobs `backend` (`./mvnw verify`), `bot` e `panel` (`npm ci` + build + `npm test`) e `docker` (build das três imagens, subida da imagem do backend com um banco vazio e sem `BOT_TOKEN`, checagem das rotas do painel sem credencial e do proxy do painel). A `main` exige `backend`, `bot` e `docker` verdes para merge; o `panel` ainda não é obrigatório.
- **CD:** ainda não existe — depende de escolher a hospedagem (ver `MEMORY.md`).

---

## Arquitetura geral

```
Telegram → bot (Node.js) → backend (Java/Spring Boot) → PostgreSQL (Supabase)
                                     ↕
                                 Gemini AI

Navegador → panel (nginx: site + proxy de /api) → backend
```

O bot é uma **camada fina**: recebe mensagens do Telegram, faz validações técnicas mínimas (mensagem não vazia, tamanho de foto aceitável) e chama o backend via HTTP. Toda lógica de negócio vive no backend. O painel também consome só o backend.

---

## `bot/`

### Estrutura (`bot/src/`)

```
bot/src/
├── bot.ts               # entrypoint: lê o .env, cria o bot e inicia o long polling
├── app.ts               # createBot(): registra os handlers (testável sem rede)
├── messages.ts          # textos, formatação do gasto e teclado de compartilhar número
├── types.ts             # contrato de req/res com o backend
├── handlers/
│   ├── start.ts         # /start
│   ├── onboarding.ts    # cadastro + pedido de telefone (reusado por vários handlers)
│   ├── contact.ts       # recebe o contato compartilhado e salva o telefone
│   ├── text.ts          # mensagem de texto: gasto ou cadastro de cartão
│   ├── photo.ts         # gasto por foto de recibo (baixa e converte para base64)
│   ├── sentAt.ts        # quando a pessoa enviou a mensagem, em ISO
│   └── errors.ts        # código de erro do backend → mensagem para o usuário
└── services/
    └── api.ts           # cliente HTTP do backend (ApiError com status e code)

bot/test/
├── support/
│   ├── ambiente.ts      # TelegramFalso, BackendFalso, montagem de updates, interceptação de downloads e logs
│   └── dados.ts         # respostas de exemplo do backend (usuário, gasto)
├── cadastro.test.ts     # /start e compartilhamento do telefone
├── gastos.test.ts       # gasto por texto e por foto
├── cartao.test.ts       # cadastro e atualização de cartão pela conversa
├── erros.test.ts        # código de erro do backend → mensagem
├── seguranca.test.ts    # grupos, contato alheio, ID de quem enviou, sem parse_mode, token fora dos logs
└── messages.test.ts     # formatação de valores, datas e gastos
```

### Responsabilidades do bot
- `handlers/` — extraem dados da mensagem do Telegram e chamam `services/api.ts`.
- `services/api.ts` — único ponto de contato com o backend; encapsula URLs, o cabeçalho `X-Telegram-User-Id`, timeout (90s) e a serialização.
- `types.ts` — define os formatos de request/response trocados com o backend.
- Validações só técnicas (texto até 1000 caracteres, foto até 10 MB, contato pertencer a quem enviou). Sem lógica de IA, sem acesso a banco de dados — tudo isso fica no backend.

---

## `panel/`

### Estrutura (`panel/`)

```
panel/
├── vite.config.ts       # build, proxy de /api no desenvolvimento e configuração do Vitest
├── nginx/default.conf.template  # produção: site estático, proxy de /api e cabeçalhos de segurança
├── src/
│   ├── App.tsx          # sessão (verificando, falha, fora ou dentro) e rotas
│   ├── session.ts       # contexto com a pessoa logada e o aviso de sessão vencida
│   ├── api/             # client.ts (único ponto de contato com o backend, ApiError) e types.ts (contrato)
│   ├── login/           # LoginPage, PhoneStep, CodeStep, ResendButton
│   ├── penny/           # o mascote: Penny (corpo e moeda), Face (expressões), useGaze e useBlink
│   ├── dashboard/       # DashboardPage, Visor, PaceChart, CategoryTable, CoinJar, BudgetList, BillList, History
│   ├── expenses/        # ExpensesPage (opções), ExpenseBrowser (lista e endereço), filtros, tabela, paginação e ExpenseDialog
│   ├── incomes/ cards/ installments/ recurring/ goals/ categories/  # uma pasta por assunto: página, diálogo e o que for só dela
│   ├── components/      # AppShell (barra lateral e menu do celular), FormDialog, ConfirmDelete, Loaded, Results, Items, Heading, Notice, MonthNav, campos, Tank (líquido), CoinBadge, Tilt e RollingMoney
│   ├── lib/             # useLoad, useActions, useMonth, useTitle, validate.ts, options.ts, phone.ts, format.ts, money.ts, month.ts e a lógica do visual: coins.ts (física), pace.ts (ritmo), mood.ts (humor e frase), installments.ts, reactions.ts, categoryIcon.ts
│   └── styles/          # base.css (cores e controles), shell.css, lists.css, visor.css, dialog.css; o CSS de uma tela só fica ao lado dela
└── test/
    ├── support/         # BackendFalso (troca o fetch), dados de exemplo e atalhos de tela
    ├── *.test.tsx       # telas, em jsdom: login, sessão, navegação, `visual` (interações do resumo, do menu e do Penny), uma por tela e `regras-comuns` (carregar, 401, criar, editar e excluir de todos os recursos)
    └── *.test.ts        # em Node: telefone, dinheiro, meses, formatos, cliente HTTP e proxy do Vite
```

### Responsabilidades do painel
- Só apresentação: regras e cálculos ficam no backend. O dashboard abre **sem** `month`, porque quem sabe o mês atual no fuso da pessoa é o backend. A lista de gastos não tem esse padrão na API, então usa `users.timezone`, nunca o fuso do navegador.
- `api/client.ts` é o único lugar com `fetch`: caminhos relativos, prazo de 30 s e erros sempre como `ApiError`.
- Não grava nada no navegador (`localStorage`, `sessionStorage` ou cookies); a sessão é o cookie `HttpOnly` do backend.

---

## `backend/`

### Stack
- **Linguagem:** Java (bytecode alvo **21 / LTS**; máquina de dev tem JDK 25)
- **Framework:** **Spring Boot 3.5.16** (Web, Data JPA, Validation, Actuator)
- **Banco:** PostgreSQL 17 no **Supabase**, migrations com **Flyway**
- **Build:** Maven, com **Maven Wrapper** (`./mvnw`) commitado
- **IA:** Google Gemini via chamada HTTP direta (`RestClient` do Spring)
- **Testes:** JUnit 5, MockMvc, Testcontainers (PostgreSQL)

### Estrutura (`backend/src/main/java/com/penny/`)

```
├── PennyApplication.java
├── config/       # Clock, agendamento, registro do resolver de usuário
├── web/          # @CurrentUser + resolver (cookie de sessão ou cabeçalho X-Telegram-User-Id) e cookie da sessão
├── controller/   # endpoints REST (finos: validam e delegam)
├── service/      # regras de negócio, Gemini, cálculo de fatura, geração de recorrentes, login e envio do código pelo Telegram
├── repository/   # Spring Data JPA (+ Specifications para filtros)
├── model/        # entidades JPA (uma por tabela) + enums de origem com conversores
├── dto/          # records de request/response
├── exception/    # ApiException e subclasses + handler global
└── scheduler/    # agendador dos lançamentos recorrentes
```

### Banco (12 tabelas)
`users` · `expense_categories` · `income_categories` · `expenses` · `incomes` · `recurring_expenses` · `recurring_incomes` · `credit_cards` · `installment_plans` · `goals` · `login_codes` · `panel_sessions`

### Endpoints

O **bot** se identifica pelo cabeçalho **`X-Telegram-User-Id`**; o **painel**, pelo cookie **`penny_session`** criado no login. As rotas `/api/auth/*` não exigem nenhum dos dois. `PUT /api/me` e `PUT /api/me/phone` só aceitam o cabeçalho.

| Método | Rota | Uso |
|--------|------|-----|
| `POST` | `/api/auth/code` | Painel: gera o código de login e envia pelo Telegram |
| `POST` | `/api/auth/verify` | Painel: confere o código, devolve o usuário e cria o cookie de sessão |
| `POST` | `/api/auth/logout` | Painel: encerra a sessão do cookie |
| `PUT` / `GET` | `/api/me` | Cadastro idempotente (cria categorias padrão) / perfil |
| `PUT` | `/api/me/phone` | Só o bot: salva o telefone (normalizado para E.164, único por conta) |
| `POST` | `/api/messages/text` | Bot: texto → IA → gasto salvo (parcelado vira plano) ou cartão cadastrado/atualizado; resposta com `type` `expense`, `credit_card_created` ou `credit_card_updated`. Aceita `sentAt` (instante ISO, opcional) |
| `POST` | `/api/expenses/photo` | Bot: foto de recibo (base64) → IA → gasto salvo. Aceita `sentAt` (opcional) |
| `GET` `POST` `PUT` `DELETE` | `/api/expenses` | Painel: listagem paginada com filtros e CRUD manual |
| `GET` `POST` `DELETE` | `/api/installment-plans` | Compras parceladas |
| `GET` `POST` `PUT` `DELETE` | `/api/expense-categories`, `/api/income-categories` | Categorias |
| `GET` `POST` `PUT` `DELETE` | `/api/credit-cards` | Cartões |
| `GET` | `/api/credit-cards/{id}/statements/{yyyy-MM}` | Fatura do mês |
| `GET` `POST` `PUT` `DELETE` | `/api/incomes` | Rendas |
| `GET` `POST` `PUT` `DELETE` | `/api/recurring-expenses`, `/api/recurring-incomes` | Gastos fixos e renda fixa |
| `GET` `POST` `PUT` `DELETE` | `/api/goals` | Metas |
| `GET` | `/api/dashboard?month=yyyy-MM` | Resumo do mês, com gasto por dia (`daily`, `previousDaily`) e os últimos 6 meses (`history`) |
| `GET` | `/actuator/health` | Healthcheck |

Erros sempre no formato `{ code, message, fields? }`, inclusive 404, 405, 415 e 500 (`INTERNAL_ERROR`, sem detalhes internos; a exceção vai só para o log).

---

## Decisões de arquitetura

- **Provider de IA: Google Gemini**, modelo **`gemini-flash-lite-latest`** (decisão de outubro/2026).
  - Chamada via HTTP direto com o `RestClient` (sem SDK), chave no cabeçalho `x-goog-api-key` (não na URL).
  - Saída estruturada com `responseSchema`. No texto, a IA diz o tipo da mensagem (`kind`: `expense`, `credit_card` ou `other`); `category` é **enum com as categorias do próprio usuário** e `creditCard` é texto livre (o nome citado), conferido pelo backend. Na foto, `creditCard` é enum com os cartões do usuário.
  - No schema do texto **todos os campos são `required`** (com `nullable`): a IA precisa devolver cada campo, mesmo vazio, e não pula o limite do cartão. Os dias do cartão vêm **como o usuário escreveu** ("dia 40" = 40), e quem valida o intervalo é o backend.
  - Motivo da troca: em out/2026 toda a linha Flash principal (`gemini-flash-latest`, `3-flash-preview`, `3.5`/`3.6`/`3.7`/`3.8-flash`) respondia 503 por sobrecarga; a linha Flash-Lite estava estável. Alias continua evitando 404 quando o Google aposenta versões.
  - Nova tentativa automática (até 3, backoff 1s/2s) em 429/500/502/503/504; erros 4xx não são repetidos.
  - Saída da IA tratada como não confiável: categoria só vale se for do próprio usuário e estiver ativa (senão "Outros"); cartão citado no texto que não é um cartão ativo do usuário → `CREDIT_CARD_NOT_REGISTERED` (na foto, é ignorado); valor acima de 9.999.999.999,99 → `AMOUNT_TOO_LARGE`, descrição cortada em 200 caracteres, parcelas acima de 99 recusadas.
  - A IA fica atrás da interface `ExpenseClassifier` (implementação `GeminiExpenseClassifier`), o que permite um classificador falso nos testes. `classifyText` devolve um `ClassifiedMessage` (gasto, cartão ou não entendido); `classifyReceipt` devolve um gasto. O `MessageService` decide o que fazer com cada tipo.
  - A chamada à IA acontece **fora da transação** do banco (`TransactionTemplate` só para persistir), para não segurar conexão do pool (5 conexões) por até 60s.
- **Backend em Java + Spring Boot** — padrão Controller → Service → Repository.
- **Bot como camada fina** — validações técnicas apenas; lógica no backend.
- **Cartão pelo bot por frase livre** (decisões do usuário, nov/2026):
  - A IA reconhece o cadastro na mesma chamada do gasto; não há conversa guiada nem estado entre mensagens.
  - Faltando nome, fechamento ou vencimento → `CREDIT_CARD_DETAILS_MISSING`, com o que falta e um exemplo. Dia fora de 1–31 → `INVALID_CREDIT_CARD_DAY`. Limite opcional; negativo é ignorado.
  - Mesmo nome de um cartão ativo (ignorando maiúsculas e acentos, com prioridade para a mesma grafia) **atualiza** fechamento, vencimento e, se vier, o limite. Gastos já lançados ficam na fatura em que estavam. Cartão removido não conta.
  - Compra por texto que cita cartão não cadastrado, removido ou de outra pessoa é **recusada** (`CREDIT_CARD_NOT_REGISTERED`) com a frase de cadastro como exemplo. Mensagem que não é gasto nem cartão → `MESSAGE_NOT_UNDERSTOOD`.
- **Bot só em conversa privada** (`bot.chatType("private")`, decisão de nov/2026): em grupo, a resposta mostraria os gastos de uma pessoa para todos, e o botão de compartilhar contato nem funciona lá.
- **Backend publicado só em `127.0.0.1` no Compose** enquanto não houver login: qualquer um na mesma rede poderia se passar por qualquer usuário pelo cabeçalho. O bot fala com ele pela rede interna do Compose.
- **Monorepo** — bot, backend e painel no mesmo repositório, em pastas irmãs.
- **Bytecode alvo Java 21** — o app roda normalmente no JVM 25 da máquina de dev; no Docker roda em JRE 21.
- **Docker:** um `Dockerfile` multi-stage **por serviço** + `compose.yaml` na raiz como orquestrador único. Container único rodando tudo foi descartado (anti-padrão: imagem com Node + Java, sem reinício/escala independentes).
- **Banco: PostgreSQL no Supabase, acessado só pelo backend.** O Supabase é usado como Postgres gerenciado; bot e painel nunca falam com o banco direto.
  - **RLS ligado em todas as tabelas, sem políticas:** bloqueia a API pública do Supabase (chave anon); o backend conecta como dono das tabelas e não é afetado.
  - Conexão pelo **Session pooler** (IPv4); a conexão direta do plano gratuito é só IPv6.
  - **Schema só por Flyway** (`backend/src/main/resources/db/migration`), nunca pelo painel do Supabase. `ddl-auto=validate`: o Hibernate valida as entidades contra o schema ao subir.
- **Modelo de dados:**
  - **Vários usuários desde o início**, todos nas mesmas tabelas com `user_id` (padrão multi-tenant por coluna).
  - **Gastos e rendas em tabelas separadas** (`expenses`/`incomes`), cada um com categorias e recorrências próprias — decisão do usuário, por organização.
  - **Categorias padrão** criadas no cadastro: 9 de gasto + **"Outros"** (`is_fallback`, não pode ser removida, só renomeada) e 1 de renda (**"Salário"**).
  - **"Remover" categoria/cartão:** se tem lançamentos, é **arquivado** (some da IA e do painel, histórico intacto); se nunca foi usado, é apagado.
  - **Parcelamento:** `installment_plans` + uma linha em `expenses` por parcela. A última parcela absorve a diferença de centavos. Parcela não é editada/removida sozinha — só o plano inteiro.
  - **Mês da fatura (`billing_month`)** = primeiro dia do **mês de vencimento**. Compra até o dia de fechamento entra na fatura que fecha naquele mês; vencimento cai no mesmo mês se `due_day > closing_day`, senão no seguinte.
  - **Editar um gasto (dez/2026):** a fatura só é recalculada se o cartão ou a data mudarem; mexer em descrição, valor ou categoria não move o gasto de fatura, mesmo que o fechamento do cartão tenha mudado. Um gasto pode manter a categoria ou o cartão já removidos, mas não mudar para outro removido; o mesmo vale para rendas e recorrentes (`EntityLookup.keptOrActive…`).
  - **Cada gasto guarda `occurred_on` (data da compra) e `billing_month` (fatura).** O dashboard soma por `occurred_on`; a fatura soma por `billing_month`.
  - **Recorrentes viram lançamentos reais** quando o dia chega (dia 31 em mês de 30 dias → último dia). `last_generated_month` impede que um lançamento apagado pelo usuário seja recriado.
  - **Pagar a fatura não gera gasto** (as compras já foram registradas).
  - Valores em `numeric(12,2)` ↔ `BigDecimal`.
- **Identificação do usuário:** um único `HandlerMethodArgumentResolver` resolve o `@CurrentUser User`:
  - Cookie `penny_session` (painel) tem prioridade. Se ele veio e é inválido, responde 401 mesmo com cabeçalho válido.
  - Sem cookie, vale o cabeçalho `X-Telegram-User-Id` (bot; inteiro positivo; em branco → `MISSING_HEADER`; 0, negativo ou não numérico → `INVALID_HEADER`).
  - Sem nenhum dos dois → 401 `NOT_AUTHENTICATED`.
  - **O cabeçalho continua sem prova de origem:** quem alcança o backend direto ainda entra como qualquer pessoa. O proxy do painel **remove** esse cabeçalho, e a chave entre bot e backend é pré-requisito para expor o backend.
- **Telefone (decisão de out/2026):**
  - **Obrigatório** e pedido no primeiro contato, explicando que serve para entrar no painel sem senha.
  - Capturado pelo botão nativo do Telegram (`request_contact`); o bot só aceita se `contact.user_id` for de quem enviou (impede compartilhar o contato de outra pessoa).
  - Guardado normalizado em **E.164** (`+5511987654321`), **único** por conta; a chave interna continua sendo o UUID (o número pode mudar — é só compartilhar de novo).
  - O ID do Telegram continua sendo como o bot identifica a pessoa em cada mensagem (o Telegram não envia o telefone nas mensagens).
- **CI no GitHub Actions** (decisão de out/2026): grátis porque o repositório é público; jobs paralelos e sem segredos (classificador falso + Testcontainers); actions fixadas por versão principal (`checkout@v7`, `setup-java@v6`, `setup-node@v7`, `upload-artifact@v7`); `permissions: contents: read`; runs antigos do mesmo PR são cancelados. Proteção da `main` exige `backend`, `bot` e `docker` verdes, sem exigir review (o dono não pode aprovar o próprio PR) e permitindo bypass do admin.
- **Login do painel (dez/2026):** a pessoa digita o telefone → o backend manda um **código de 6 dígitos pelo Telegram** (Bot API `sendMessage`, com o mesmo `BOT_TOKEN`) → ela digita o código e ganha a sessão. Telefone sozinho nunca libera acesso. Sem número cadastrado → `PHONE_NUMBER_NOT_REGISTERED`, mandando abrir o bot.
  - **Código:** vale 5 min, uso único, só o último vale, até 5 tentativas (`TOO_MANY_LOGIN_ATTEMPTS`). Errado, vencido ou usado respondem igual: 401 `INVALID_LOGIN_CODE`. Gravado como HMAC-SHA256 com chave derivada do `BOT_TOKEN` (hash simples de 6 dígitos se quebra na hora).
  - **Pedidos:** 60 s entre dois e no máximo 5 por hora deslizante por conta (`LOGIN_CODE_RATE_LIMITED`). Envio que falha apaga o código e não conta.
  - **Sessão:** 30 dias fixos, token aleatório de 32 bytes guardado só como SHA-256; cookie `HttpOnly`, `Secure`, `SameSite=Strict`, `Path=/api`. `PANEL_COOKIE_SECURE=false` desliga o `Secure` para teste local sem HTTPS.
  - Pedidos e tentativas são serializados travando a linha do usuário (`findByPhoneNumberForUpdate`). O `verify` usa `noRollbackFor = ApiException.class`, senão o rollback desfaria a contagem de tentativas. O envio ao Telegram acontece fora da transação e sem nova tentativa.
  - O token do bot vai na URL da Bot API: exceções do `RestClient` **nunca** são logadas com a mensagem nem encadeadas como causa.
  - Telefone só muda pelo bot (`PUT /api/me/phone` exige o cabeçalho), porque o número precisa vir do contato confirmado pelo Telegram.
- **Painel (dez/2026):**
  - **Mesmo endereço para site e API:** o proxy repassa só `/api/`, então não há CORS e o cookie `SameSite=Strict` funciona. Vite no desenvolvimento, nginx em produção.
  - **O proxy remove `X-Telegram-User-Id` nos dois ambientes.** Conferido por `panel/test/proxy.test.ts` (Vite) e pelo job `docker` (nginx). Nunca afrouxar.
  - nginx com `Content-Security-Policy` sem `unsafe-inline`: nada de `<script>` ou `<style>` embutido no HTML, nem recurso de outro domínio. `style={{ }}` do React funciona.
  - `proxy_pass` com variável + `resolver 127.0.0.11`: o painel sobe sem o backend no ar e acha o novo IP quando o container do backend é recriado.
  - Só 401 leva ao login; falha de rede ou 5xx mostra erro com "Tentar de novo". Se o logout falhar, a pessoa continua dentro e é avisada (o cookie não pode ser apagado pelo JavaScript).
  - **Mês, filtros e página ficam no endereço** (`mes`, `categoria`, `cartao`, `pagina`): recarregar e o botão voltar funcionam. Valor inválido ou de outra conta é ignorado antes de chegar ao backend. Sair limpa o endereço; sessão vencida mantém, para a pessoa voltar de onde parou.
  - **Gravação sem resposta é tratada como incerta:** depois de uma falha, fechar o diálogo recarrega a lista. Excluir algo que já não existe (404) conta como sucesso.
  - **Criação sem resposta** (rede, tempo esgotado, 502) avisa "Não consegui confirmar se foi salvo…", porque repetir duplicaria o lançamento.
  - `PUT` manda sempre o registro inteiro, inclusive o que a tela não mostra (cor da categoria): o backend troca tudo, e em metas `savedAmount` ausente vira zero.
  - Cada seção carrega a lista e as opções dos seus formulários juntas: se uma falhar, a seção mostra a falha, nunca um formulário pela metade.
  - Trocar de mês cancela o pedido anterior e mantém os dados antigos esmaecidos até a resposta; se falhar, eles saem da tela.
  - Porta **8081** no Compose (a 3000 costuma estar ocupada por outros projetos).
- **Identidade visual do painel (dez/2026, pedido do usuário):** moderno, descontraído, com animações que façam sentido e gráficos diferentes, sem excesso de informação.
  - **Conceito:** a tela escura do rosto do Penny (o "visor") é a superfície dos gráficos; moeda, líquido e cartão são os objetos que se repetem em todas as telas. Tela nova reaproveita esses três antes de inventar outro.
  - **Cores** em `styles/base.css`: papel `#e9effb`, azul `#2b5cf0`, laranja `#ff7a1a`, coral `#dc2947` só para o que estourou, tinta `#0d1738`, visor `#0f1836`. Texto sobre laranja é sempre a tinta escura (branco não tem contraste). Fontes **Gabarito** (títulos e números) e **Onest** (texto), servidas pelo próprio site.
  - **Só tema claro:** o escuro automático saiu para a identidade aparecer sempre. Se voltar, precisa de desenho próprio.
  - **Laranja marca uma coisa por vez:** a ação principal, a maior categoria ou o "saiu". Não usar como enfeite.
  - **Mascote em camadas** (`public/penny-corpo.webp` sem moeda e sem rosto, `penny-moeda.webp`): rosto em SVG por cima. A logo original está fora do repositório, em `Downloads/new_penny.jpeg` do usuário.
  - **Nada depende de animação para aparecer:** entradas de página e de lista são CSS; o `motion` fica para o que precisa dele. Com "reduzir movimento", tudo aparece parado e completo; espera entre itens de lista tem teto (`min(…)`), senão listas longas ficam invisíveis por segundos.
  - **Todo gráfico tem o dado em texto:** o cofre de moedas é `aria-hidden` porque a tabela ao lado traz os valores; o gráfico de ritmo é um `slider` que anda com as setas e diz o valor de cada dia.
- **Fuso horário por usuário** (`users.timezone`, padrão `America/Sao_Paulo`): "hoje" é calculado no fuso do usuário com um `Clock` injetável (o container roda em UTC).
  - **Em mensagens do bot, "hoje" é o dia em que a pessoa enviou** (`sentAt`), não o dia em que o servidor processou: o Telegram guarda mensagens por até 24 h com o bot desligado. Sem `sentAt`, ou com horário à frente do servidor, vale o relógio do servidor. "Ontem" no texto também conta a partir do envio.

## Decisões de estrutura
- `LICENSE` e `README.md` (visão geral) na raiz; cada subprojeto tem seu `README.md`.
- `.gitignore` da raiz é próprio do monorepo; o backend tem também o seu (`backend/.gitignore`).
- Variáveis de ambiente: `bot/.env` (`BOT_TOKEN`, `BACKEND_URL`) e `backend/.env` (`GEMINI_API_KEY`, `DB_URL`, `DB_USERNAME`, `DB_PASSWORD`, `BOT_TOKEN` igual ao do bot e, opcional, `PANEL_COOKIE_SECURE`), com templates `.env.example`. O painel não tem `.env`: só `BACKEND_URL`, opcional, no ambiente do Vite ou do nginx.
- **`DB_URL` no formato JDBC, sem credenciais:** `jdbc:postgresql://<host-do-session-pooler>:5432/postgres?sslmode=require`; usuário e senha só em `DB_USERNAME`/`DB_PASSWORD`.
- O Spring lê `backend/.env` via `spring.config.import=optional:file:.env[.properties]` (rodar a partir de `backend/`). No Docker, o Compose injeta as variáveis com **`env_file` em `format: raw`** (sem interpolar `$`).
- Testes usam o profile `test` (`src/test/resources/application-test.properties`), com agendador desligado.

---

## Bibliotecas e dependências
- **Spring Boot 3.5.16:** `starter-web`, `starter-data-jpa`, `starter-validation`, `starter-actuator`, `starter-test`.
- **Flyway** (`flyway-core` + `flyway-database-postgresql`): schema versionado e aplicado na subida.
- **Driver PostgreSQL** (`org.postgresql:postgresql`).
- **Actuator:** expõe `/actuator/health` para o healthcheck do Docker (o bot só sobe com o backend saudável).
- **Testcontainers** (`spring-boot-testcontainers`, `junit-jupiter`, `postgresql`): testes de integração contra Postgres 17 real (requer Docker).
- **Maven Wrapper (`./mvnw`)** commitado.
- Sem SDK do Gemini e sem lib de `.env`: `RestClient` + Jackson + `spring.config.import`.
- **Bot sem lib de teste:** `node:test` + `node:assert/strict` do próprio Node; os testes são compilados pelo `tsc` (`tsconfig.test.json` → `build-test/`), sem depender do `ts-node`.

- **Painel:** `react`, `react-dom`, `react-router` (páginas e filtros no endereço), `vite`, `@vitejs/plugin-react`, `typescript` (5.9, a mesma linha do bot), `vitest`, `jsdom` e Testing Library. `motion` (animação com molas; usar `motion/react`, não `motion/react-m`), `lucide-react` (ícones) e `@fontsource-variable/gabarito` e `onest` (fontes locais, por causa da CSP). Gráficos em SVG, HTML e CSS, sem biblioteca. Imagem final `nginxinc/nginx-unprivileged` (não roda como root).

## Padrões de código
- **Sem comentários no código**, em nenhum arquivo (inclusive testes e configs). Pendências ficam no `MEMORY.md`, não em `TODO` no código.
- **Commits e PRs só no nome do usuário:** nunca adicionar `Co-Authored-By` nem "Generated with Claude Code".
- **Bot:**
  - Imports relativos em ESM/`nodenext` usam extensão `.js`.
  - Todo texto mostrado ao usuário fica em `messages.ts`; handlers não montam mensagens soltas.
  - Erros da API sempre passam por `responderErro()` (decide pela `code`, nunca pelo texto).
  - Valores com `Intl.NumberFormat("pt-BR", BRL)`, datas como `dd/mm/aaaa`, mês da fatura por extenso.
- **Painel:**
  - Código em inglês, textos da tela e descrições de teste em português. Um componente por arquivo, com subcomponentes pequenos no mesmo arquivo.
  - Erro mostrado é o `message` do backend; decisão de tela só por `code` ou `status`.
  - Datas `yyyy-MM-dd` nunca passam por `new Date()` local (voltariam um dia no fuso do Brasil). Os testes rodam em `America/Sao_Paulo` para pegar isso.
  - Cores só por variável CSS. Coral e laranja de aviso sempre com ícone e texto, nunca só a cor.
  - Lógica do visual (física, ritmo, humor) em `lib/`, sem React, com teste próprio; o componente só desenha.
  - Leitura de dados sempre por `useLoad(chave, função)` com `<Loaded>`: cancela o pedido anterior, trata 401, falha e "Tentar de novo". Tela nova não reimplementa isso.
  - Criar e editar em `FormDialog` (com `creating` na criação), excluir em `ConfirmDelete`, estado dos três em `useActions(recarregar)`. Validação com as funções de `lib/validate.ts`, que lançam `FieldError(campo, mensagem)`; o `name` do campo é o que recebe foco e `aria-invalid`.
  - Recurso novo entra na tabela de `regras-comuns.test.tsx`; só o que é próprio dele vai em um arquivo separado.
  - Valor digitado passa por `parseMoney` (formato brasileiro) e volta com `formatAmount`.
  - Nomes acessíveis (`role`, `aria-label`, rótulos) fazem parte do contrato: os testes acham os elementos por eles.
- **Backend:**
  - DTOs são **Java records**, com `static from(entidade)` nos de resposta.
  - Controllers finos: `@Valid` no corpo, `@CurrentUser User` para o usuário, delegam ao service.
  - Services com `@Transactional` (`readOnly` nas leituras); o mapeamento para DTO acontece **dentro** da transação (`open-in-view=false`).
  - Toda busca por id é escopada ao usuário (`findByIdAndUser`); recurso de outro usuário responde 404.
  - Erros de negócio via `ApiException` e subclasses (`NotFoundException` 404, `ConflictException` 409, `BusinessRuleException` 422, `GeminiException` 502), sempre com `code` estável em inglês e `message` em português.
  - Enums gravados como texto minúsculo no banco via `AttributeConverter` e serializados com `@JsonValue`.
  - Colunas `smallint` mapeadas como `Integer` com `@JdbcTypeCode(SqlTypes.SMALLINT)`.
  - Datas "de hoje" sempre via `Clock` injetado + fuso do usuário, nunca `LocalDate.now()` puro.
- **Testes:** classe base `IntegrationTest` (MockMvc + Testcontainers + `FakeExpenseClassifier` + `FakeLoginCodeSender` + `MutableClock`; `logIn(user)` devolve o cookie de sessão); cada teste cria seu próprio usuário com ID único em vez de limpar o banco.
  - Segurança do backend em `TenantIsolationTest`, `RequestHardeningTest`, `AiOutputHandlingTest`, `PlatformSecurityTest`, `LoginCodeRequestTest`, `LoginVerificationTest` e `PanelSessionTest`. **Recurso novo entra no `TenantIsolationTest`** (outro usuário recebe 404 em leitura, edição, remoção e referência). Tabela nova precisa de RLS, senão o `PlatformSecurityTest` falha.
  - **Funcionalidade nova começa pelos testes** (pedido do usuário, nov/2026): especificação → testes → revisão independente dos testes (agente que só vê a especificação e os testes) → rodar contra um esqueleto só com tipos e ver falhar → código → plantar bugs para conferir que os testes pegam.
  - Bot: `test/*.test.ts` com descrições em português; `TelegramFalso` captura as chamadas à Bot API, `BackendFalso` é um servidor HTTP local, `interceptarDownloads` simula o download de fotos e `capturarErros` silencia e lê o `console.error`.
  - Painel: `BackendFalso` troca o `fetch`, responde por rota e em fila, respeita cancelamento e acusa chamada não prevista; `pendente()` segura uma resposta para testar corridas, `eco()` devolve o que foi enviado e `arquivaveis()` só devolve os removidos quando a chamada pede. Os testes rodam como "reduzir movimento"; só `cofre-animado.test.tsx` liga a animação, com `requestAnimationFrame` falso. O jsdom não tem `showModal`: o `setup.ts` simula o `<dialog>`, inclusive Esc e a devolução do foco.
- **CI:** o profile `test` define `BOT_TOKEN` e `GEMINI_API_KEY`, então configuração que falta em produção só aparece no job `docker`, que sobe a imagem de verdade. Testes nunca podem depender de segredos ou serviços externos reais (Gemini, Supabase, Telegram) — senão quebram no GitHub Actions. Um PR só vai para merge com o CI verde.

## Problemas e soluções
- **Máquina sem JDK:** rodar o Maven num container `eclipse-temurin:21-jdk` com o socket do Docker montado e `TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal` (comando no `MEMORY.md`).
- **Teste de concorrência com uma rodada só passa por sorte:** sem a trava no banco, um teste com 8 pedidos simultâneos chegou a passar; repetir em várias rodadas.
- **JDK 25 na máquina x suporte do Spring Boot:** compilamos mirando **Java 21 (LTS)**.
- **`gemini-1.5-flash` descontinuado (404) e linha 2.5 bloqueada para chaves novas:** migramos para aliases. Em out/2026 a linha Flash principal ficou sobrecarregada (503) → `gemini-flash-lite-latest` + nova tentativa automática.
- **Spring Boot não lê `.env` nativamente:** `spring.config.import=optional:file:.env[.properties]`.
- **Fish faz glob de `[...]` e `^` em one-liners:** scripts de teste em arquivo no scratchpad.
- **Docker Desktop reinicia sozinho ao atualizar:** um `docker` falhando logo após o build pode ser isso; esperar o daemon voltar.
- **Container em UTC gravava "hoje" com a data de amanhã após as 21h:** fuso por usuário + `Clock` injetável.
- **Supabase: conexão direta é só IPv6:** usar o Session pooler (IPv4).
- **Senha com `$` chegava cortada no container:** o Compose interpola `$` no `env_file` → `format: raw`.
- **`DB_URL` colado no formato `postgresql://usuario:senha@host`:** o Spring exige JDBC sem credenciais; ao validar o `.env`, separar pelo **último** `@` (senhas podem conter `@`) e nunca imprimir valores.
- **`ALTER TABLE flyway_schema_history` dentro de migration trava** (o Flyway mantém a tabela em uso) → RLS da tabela do Flyway via callback `afterMigrate.sql`.
- **`docker compose logs` mostra logs de execuções antigas** se o container só reiniciou: usar `--force-recreate` e `--since`.
- **Backend em loop de falha de senha** pode levar o Supabase a bloquear o IP: parar o container (`docker compose stop backend`) assim que o erro aparecer.
- **`node --test` não roda o TypeScript do bot direto** (os imports usam `.js`): os testes são compilados antes com `tsconfig.test.json`.
- **`jsonPath(...).doesNotExist()` passa quando o campo vem `null`:** para garantir que o campo não aparece, usar `assertThat(body(...).has("campo")).isFalse()`.
- **Porta `"8080:8080"` no Compose abre para a rede toda** (o Docker Desktop publica em `0.0.0.0`): usar `"127.0.0.1:8080:8080"`.
- **Gemini omitia campos opcionais do schema** (o limite do cartão sumia de vez em quando): todos os campos do schema de texto viraram `required` com `nullable`.
- **Prompt com faixa de valores ("de 1 a 31") fazia a IA devolver `null` para dia inválido**, e o bot respondia "faltou o dia": a IA devolve o número como escrito e o backend valida.
- **Supabase gratuito pausa o projeto após cerca de uma semana sem uso:** o backend falha com `(ENOTFOUND) tenant/user postgres.<ref> not found`; parar os containers e reativar no painel do Supabase (Restore project).
- **Cookies de `localhost` valem para todas as portas:** o navegador manda ao Penny os cookies de outros projetos locais, e vice-versa. Ao depurar, nunca listar `document.cookie`; conferir só o nome esperado.
- **Testes do painel estourando o tempo todos juntos** costuma ser a máquina sobrecarregada (`uptime` com carga muito acima do número de núcleos), não o código: esperar ou rodar com `npx vitest run --maxWorkers=2`.
- **Tela do painel em branco com o `motion/react-m`:** esses componentes só animam dentro de `LazyMotion`; sem ele, param no estado inicial (`opacity: 0`). Usar `motion/react`.
- **`pathLength` do `motion` com `vector-effect: non-scaling-stroke`** desenha pedaços soltos da linha: revelar com `clip-path`.
- **Vite embute arquivos pequenos como `data:`**, e a CSP bloqueia fonte assim: `build.assetsInlineLimit: 0`.
- **Navegador embutido do app não roda animações com a janela fechada:** para conferir movimento, usar o Chrome.
- **Cota gratuita do Gemini Flash-Lite: 15 requisições por minuto:** testes manuais em sequência esbarram nela (429), e a nova tentativa automática ajuda só em parte.

---

## Próximos passos
Detalhes e status em [`MEMORY.md`](./MEMORY.md).
- **Painel:** visual aprovado pelo usuário e conferido com a conta real (dez/2026); ajustar conforme o uso.
- **CD (por último):** só depois do painel pronto e aprovado; escolher hospedagem (bot precisa de processo sempre ligado), publicar imagens no GHCR e fazer deploy a cada merge na `main`.
- **Backend:** chave de API entre bot e backend, limite de tamanho de requisição e de uso (rate limit, inclusive por IP no login), recibos no Supabase Storage (`receipt_path`), deploy.
- **Bot:** processar mensagens em paralelo (grammY runner): hoje uma chamada lenta à IA segura as mensagens de todo mundo.

---

## Instruções para o Claude

- Provider de IA definido: **Google Gemini** (modelo atual: `gemini-flash-lite-latest`). Não sugerir outros providers.
- **Monorepo:** bot, backend e painel vivem no mesmo repositório (pastas irmãs). Não sugerir separar em repositórios distintos.
- O bot usa ESM (`"type": "module"`); manter compatibilidade ao adicionar dependências.
- O painel usa **React + Vite + TypeScript** (decisão de 29/12/2026). Não sugerir outros frameworks.
- O backend usa **Spring Boot 3.5.16 com Maven**, bytecode alvo **Java 21**; DTOs como Java records. Não sugerir outros frameworks Java.
- **Não escrever comentários** em nenhum código; não remover comentários existentes sem pedido explícito.
- Mudanças de schema **sempre** por nova migration Flyway (`V<n>__descricao.sql`), nunca editando uma já aplicada.
- Nunca imprimir valores de `.env` (senhas, tokens, chaves) em comandos ou respostas.
- Commits e PRs **sem** `Co-Authored-By` e sem menção ao Claude; trabalhar em branch e abrir PR para o usuário mergear.
- **A cada PR criado:** atualizar este `CLAUDE.md` (se algo permanente mudou) e o **`MEMORY.md`** (sempre), e espelhar as mudanças no `AGENTS.md`.

---

## Ritual de encerramento (`/checkpoint`)

Ao receber o comando `/checkpoint`, atualizar este arquivo com o resumo da sessão:
- **Estado atual** — o que mudou no que foi implementado.
- **Decisões de arquitetura** — novas decisões ou mudanças.
- **Bibliotecas e dependências** — adições com motivo da escolha.
- **Padrões de código** — convenções definidas.
- **Problemas e soluções** — problemas encontrados e como foram resolvidos.
- **Próximos passos** — o que ficou planejado.

Incluir apenas seções com conteúdo novo. Usar português e bullet points concisos.
