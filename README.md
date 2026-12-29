# PennyBot

[![CI](https://github.com/paulogosik/penny/actions/workflows/ci.yml/badge.svg)](https://github.com/paulogosik/penny/actions/workflows/ci.yml)

Assistente de finanças pessoais: você registra gastos pelo **Telegram** (texto ou foto de recibo), uma **IA** classifica automaticamente e um **painel web** mostra o resumo do mês.

```
Telegram → bot (Node.js) → backend (Java/Spring Boot) → PostgreSQL (Supabase)
                                   ↕
                               Gemini AI

Navegador → painel (React + nginx) → backend
```

## Estrutura do repositório

| Pasta | Descrição |
|-------|-----------|
| [`bot/`](./bot/) | Bot do Telegram (Node.js + TypeScript + [Grammy](https://grammy.dev/)). |
| [`backend/`](./backend/) | API REST em Java (Spring Boot) — classificação por IA e persistência. |
| [`panel/`](./panel/) | Painel web (React + Vite + TypeScript): login pelo Telegram, dashboard do mês, gastos e categorias. |
| [`compose.yaml`](./compose.yaml) | Orquestração dos serviços com Docker Compose. |

O painel está em construção: login, dashboard do mês, gastos e categorias prontos; cartões, faturas, rendas, recorrentes e metas vêm na próxima etapa. A API para tudo isso já existe no backend.

---

## Rodando com Docker (recomendado)

Cada serviço tem o próprio `Dockerfile` (build multi-stage) e o `compose.yaml` na raiz sobe tudo junto, já com a rede interna entre bot e backend.

```bash
cp bot/.env.example bot/.env           # defina BOT_TOKEN
cp backend/.env.example backend/.env   # defina GEMINI_API_KEY, as variáveis DB_* do Supabase e o mesmo BOT_TOKEN do bot
docker compose up --build
```

- O backend fica em `http://localhost:8080`, só para a própria máquina (a porta não é aberta para a rede, porque o cabeçalho que identifica o bot ainda não tem senha), e tem healthcheck em `/actuator/health`.
- O painel fica em `http://localhost:8081`, também só para a própria máquina. Para entrar, use o telefone compartilhado com o bot.
- O bot só sobe depois que o backend está saudável e fala com ele por `http://backend:8080` (rede interna do Compose).

Comandos úteis:

```bash
docker compose logs -f bot       # acompanhar os logs do bot
docker compose down              # derrubar tudo
```

---

## Bot (`bot/`)

Camada fina: recebe mensagens do Telegram, faz validações técnicas mínimas e repassa ao backend. Sem lógica de negócio e **sem árvore de comandos**: depois do `/start`, é só conversar.

**Funcionalidades**
- **Primeiro contato:** o `/start` cria a conta e pede o número de telefone pelo botão nativo do Telegram, explicando que ele serve para entrar no painel sem senha.
- Registro de gasto por **texto livre** ("uber ontem 23,50", "tênis de 600 em 6x no nubank").
- Registro de gasto por **foto de recibo**.
- Cadastro de **cartão de crédito** por frase livre ("meu cartão Nubank fecha dia 3 e vence dia 10"); mandar de novo com o mesmo nome atualiza os dias.
- Resposta com categoria, valor, data, cartão, fatura e parcelas; erros viram mensagens amigáveis.

**Como rodar sem Docker**
```bash
cd bot
cp .env.example .env   # defina BOT_TOKEN e BACKEND_URL
npm install
npm run dev
```

Mais detalhes em [`bot/README.md`](./bot/README.md).

---

## Backend (`backend/`)

API REST que classifica os gastos com IA e cuida de toda a regra de negócio. Padrão Controller → Service → Repository.

**Funcionalidades**
- **Gastos por texto e por foto de recibo**, classificados pelo Google Gemini (`gemini-flash-lite-latest`) com as categorias e os cartões do próprio usuário, a data no fuso dele e detecção de compras parceladas. No texto, a IA também reconhece o **cadastro de um cartão**.
- **Cartões de crédito** com fatura calculada pelo dia de fechamento e vencimento, e **parcelamentos** distribuídos nas faturas seguintes.
- **Gastos fixos e renda mensal** gerados automaticamente todo mês.
- **Login do painel sem senha:** a pessoa digita o telefone, recebe um código de 6 dígitos no Telegram e ganha uma sessão de 30 dias em cookie.
- **Categorias** de gasto e de renda gerenciadas pelo usuário (com orçamento mensal), **metas** de economia e **dashboard** do mês.
- Banco **PostgreSQL no [Supabase](https://supabase.com/)**, com o schema versionado via **Flyway** em [`db/migration`](./backend/src/main/resources/db/migration/) e RLS ligado em todas as tabelas.

**API**

O painel se identifica pelo cookie de sessão criado no login; o bot, pelo cabeçalho `X-Telegram-User-Id`. Se vierem os dois, vale o cookie. Erros seguem o formato `{ "code", "message", "fields" }`.

| Rota | Uso |
|------|-----|
| `POST /api/auth/code` | Painel: envia o código de login pelo Telegram para o telefone informado |
| `POST /api/auth/verify` | Painel: confere o código e cria a sessão (cookie `penny_session`) |
| `POST /api/auth/logout` | Painel: encerra a sessão |
| `PUT /api/me` | Bot: cadastro (cria as categorias padrão); idempotente |
| `PUT /api/me/phone` | Bot: salva o telefone (obrigatório para registrar gastos) |
| `POST /api/messages/text` · `POST /api/expenses/photo` | Bot: mensagem de texto (gasto ou cadastro de cartão) e foto de recibo |
| `/api/expenses` | Listagem paginada com filtros (`from`, `to`, `categoryId`, `creditCardId`, `billingMonth`) e CRUD |
| `/api/installment-plans` | Compras parceladas |
| `/api/expense-categories` · `/api/income-categories` | Categorias |
| `/api/credit-cards` · `/api/credit-cards/{id}/statements/{yyyy-MM}` | Cartões e fatura do mês |
| `/api/incomes` | Rendas |
| `/api/recurring-expenses` · `/api/recurring-incomes` | Gastos fixos e renda fixa |
| `/api/goals` | Metas |
| `GET /api/dashboard?month=yyyy-MM` | Resumo do mês: totais, gastos por categoria vs. orçamento, faturas |
| `GET /actuator/health` | Healthcheck |

**Como rodar sem Docker**
```bash
cd backend
cp .env.example .env   # defina GEMINI_API_KEY, as variáveis DB_* e o BOT_TOKEN
./mvnw spring-boot:run # sobe em http://localhost:8080
```

> Rode a partir da pasta `backend/`: o Spring lê o `.env` relativo ao diretório de execução. O `./mvnw` (Maven Wrapper) dispensa ter o Maven instalado.

**Exemplo**
```bash
curl -X PUT http://localhost:8080/api/me \
  -H 'X-Telegram-User-Id: 123' -H 'Content-Type: application/json' \
  -d '{"name":"Paulo"}'

curl -X PUT http://localhost:8080/api/me/phone \
  -H 'X-Telegram-User-Id: 123' -H 'Content-Type: application/json' \
  -d '{"phoneNumber":"+5511987654321"}'

curl -X POST http://localhost:8080/api/messages/text \
  -H 'X-Telegram-User-Id: 123' -H 'Content-Type: application/json' \
  -d '{"text":"meu cartão nubank fecha dia 3 e vence dia 10"}'

curl -X POST http://localhost:8080/api/messages/text \
  -H 'X-Telegram-User-Id: 123' -H 'Content-Type: application/json' \
  -d '{"text":"comprei um tênis de 600 em 6x no nubank"}'
```

**Testes**
```bash
cd backend
./mvnw test   # precisa do Docker rodando: os testes sobem um PostgreSQL real com Testcontainers
```

```bash
cd bot
npm test      # compila e roda os testes com o node:test, sem Telegram nem backend de verdade
```

Além dos fluxos de cada funcionalidade, as duas suítes cobrem segurança: isolamento entre usuários em todos os recursos, validação de entradas, formato padrão de erro sem detalhes internos, RLS em todas as tabelas, Actuator fechado, CORS, limites e uso único do código de login, chave do Gemini fora da URL, bot só em conversa privada e token do bot fora dos logs.

```bash
cd panel
npm test      # telas com backend falso e o proxy do Vite de verdade, sem rede externa
```

---

## Painel (`panel/`)

Site estático que só fala com o backend, por um proxy de `/api` no mesmo endereço. O proxy remove o cabeçalho `X-Telegram-User-Id`, que é do bot: sem isso, qualquer visitante poderia se passar por outra pessoa.

**Como rodar sem Docker** (com o backend em `http://localhost:8080`)
```bash
cd panel
npm install
npm run dev   # http://localhost:5173
```

Mais detalhes em [`panel/README.md`](./panel/README.md).

---

## Integração contínua

Cada PR e cada push na `main` rodam o workflow [`ci.yml`](./.github/workflows/ci.yml) no GitHub Actions, com quatro verificações em paralelo:

| Job | O que verifica |
|-----|----------------|
| `backend` | `./mvnw verify`: todos os testes (inclusive os de integração com PostgreSQL via Testcontainers) e o empacotamento |
| `bot` | `npm ci`, compilação do TypeScript e testes (`npm test`) |
| `panel` | `npm ci`, checagem de tipos, build e testes (`npm test`) |
| `docker` | Build das três imagens; sobe a do backend com um banco vazio, confere as rotas do painel sem credencial e confere que o proxy do painel remove o cabeçalho do bot |

O CI não precisa de nenhum segredo: os testes usam um classificador de IA falso, um Telegram falso e um banco descartável. A `main` só aceita merge com `backend`, `bot` e `docker` verdes.

---

## Requisitos

- **Docker** com Docker Compose — para rodar tudo junto.
- Para desenvolvimento sem Docker: **Node.js** 24+ (bot e painel) e **Java** 21+ (backend).
- Token do Telegram via [@BotFather](https://t.me/BotFather) e chave do Gemini via [Google AI Studio](https://aistudio.google.com/apikey).

## Licença

Veja [LICENSE](./LICENSE).
