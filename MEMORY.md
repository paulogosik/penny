# PennyBot — memória do projeto

Diário do projeto, usado como contexto externo entre sessões. O [`CLAUDE.md`](./CLAUDE.md) guarda o que é permanente (arquitetura, decisões, padrões); este arquivo guarda **o momento atual, o histórico de cada PR, pendências e armadilhas já encontradas**.

**Como manter:** atualizar a cada PR criado. Entradas novas no topo de cada seção. Datas absolutas.

---

## Onde paramos (30/12/2026)

- **Stack do painel definida pelo usuário: React + Vite + TypeScript.** Plano aprovado, um PR por etapa:
  1. **Login no backend** — PRs #9 e #10 (mergeados).
  2. **Base do painel:** projeto, tela de login e dashboard do mês — PR #11 (mergeado).
  3. **Gastos** (listar, filtrar, editar, excluir) **e categorias** — PR #12 (mergeado).
  4. **Restante:** criar gasto, cartões, faturas, parcelamentos, rendas (e categorias de renda), recorrentes e metas — PR #13 (mergeado).
  5. **Identidade visual** — PR #14 (mergeado), aprovada pelo usuário no mesmo dia ("Gostei, vou mergear"); dois detalhes no PR #15 (mergeado). Pedido do usuário em 29/12/2026: seguir as cores da logo nova (branco azulado, azul e laranja mais vivo), "muito bonito e muito moderno, cheio de animações", descontraído, com gráficos diferentes e sem excesso de informação.
- **A pasta do projeto foi clonada de novo em 29/12/2026**, sem os `.env`. Eles foram recriados e o usuário já preencheu. O backend agora também precisa do `BOT_TOKEN` (o mesmo do bot).
- **Login testado de ponta a ponta com o Telegram, o Supabase e o Chrome reais** em 29/12/2026 (detalhes no PR #9). A migration V4 já está aplicada no Supabase.
- **Decisões do usuário (03/12/2026), ainda valendo:** deploy por último, depois do painel pronto e aprovado (talvez nem seja feito); não abrir para outras pessoas por enquanto.
- **Dados de teste na conta do usuário:** cartão "PennyTeste" (fecha 8, vence 15, limite R$ 3.000), compra parcelada de um fone (3x R$ 200) e 4 gastos avulsos de 02 e 03/12/2026. Ficam como exemplo para o painel; apagar quando o usuário pedir.
- PRs #1 a #15 mergeados; #16 aberto.
- **Deploy adiado pelo usuário em 30/12/2026:** ele quer opção sem custo e vai pensar se adapta o projeto. Comparação em "CD", abaixo.

---

## Pendências e decisões em aberto

### Painel: o que falta
- **Tornar o job `panel` obrigatório na proteção da `main`** (Settings → Branches no GitHub): hoje só `backend`, `bot` e `docker` barram o merge. Depende do usuário.
- **Painel testado com a conta real em 29/12/2026** (Telegram, Supabase e Chrome do usuário): login, todas as telas, meses, saída e valores iguais aos do banco, sem gravar nada. Falta o Safari e um celular de verdade.
- **Tema escuro:** saiu na reforma visual (PR #14). Se o usuário sentir falta, desenhar um próprio.
- **Fora do plano, a decidir:** cor das categorias (guardada, mas sem tela), restaurar categoria ou cartão removido (a API não tem) e editar compra direto na fatura.
- O cookie é `Secure`. O Chrome aceita em `http://localhost` (conferido); o Safari pode recusar (usar `PANEL_COOKIE_SECURE=false` no `backend/.env`).
- **Limites conhecidos, aceitos enquanto o projeto é pessoal:** só há limite por conta (não por IP); quem sabe o telefone pode gastar os 5 pedidos da hora do dono; pedidos cujo envio falha não têm limite; a resposta do pedido revela se o número tem conta; não existe "sair de todos os aparelhos".

### CD (deploy contínuo) — por último
- Decisão do usuário (03/12/2026): só depois do painel pronto, testado e aprovado; ele ainda não sabe se o projeto vai ser publicado.
- Falta escolher a hospedagem. O bot usa long polling, então precisa de um processo sempre ligado (VPS, Railway, Fly.io...; quase todas com custo mensal).
- Plano: a cada merge na `main`, gerar as imagens, publicar no GHCR e atualizar o servidor. Segredos no GitHub Secrets ou no painel da hospedagem.
- Rodando bot + backend juntos (como no `compose.yaml`), o backend não precisa ficar exposto na internet, o que contorna a falta de autenticação até o painel existir.
- **Hospedagem, comparação de 30/12/2026** (preços mudam; conferir antes de decidir):
  - O Penny usa cerca de 410 a 450 MB no total (backend 270 a 335, bot 120, painel 10 a 20) e roda em ARM. O banco fica em `us-east-1`; hospedar perto dele.
  - **Sem custo:** o próprio computador (o Telegram guarda as mensagens por até 24 h, e o PR #16 acerta a data delas) ou Oracle Always Free (2 OCPU ARM e 12 GB; pede cartão, pode não ter vaga e recolhe máquina ociosa, então pedir uma pequena).
  - Northflank grátis só aceita 2 serviços (o Penny tem 3). No Google Cloud a `e2-micro` é grátis, mas o IPv4 custa cerca de US$ 3,65 por mês.
  - **Pagas:** DigitalOcean 1 GB US$ 6; Lightsail 1 GB US$ 7; Railway a partir de US$ 5; Fly.io por uso; Render US$ 21 (cobra por serviço).
  - Fora do Docker, o `resolver 127.0.0.11` do nginx do painel não existe: Railway, Fly.io e Render exigem adaptar.

### Cartão pelo bot: o que ficou de fora
- Listar, renomear ou remover cartão pela conversa ("quais cartões eu tenho?", "apaga o cartão inter"). Hoje só cadastra e atualiza dias/limite.
- A API de cartões do painel compara nome com `upper()`, que diferencia acento: "Itaú" e "Itau" podem coexistir. O bot nunca cria essa duplicata (compara sem acento) e, se ela existir, prefere a mesma grafia. Avaliar se o painel deve recusar.
- Compra "no crédito" sem nome de cartão é salva sem cartão, mesmo que a pessoa tenha um só.

### Antes de expor o backend fora da máquina
- Fora de prioridade por decisão do usuário (03/12/2026): o projeto é pessoal e não vai ser aberto para outras pessoas por enquanto.
- **Autenticação:** hoje qualquer um que alcance o backend pode se passar por qualquer usuário via `X-Telegram-User-Id`. O login do painel (PR #9) não muda isso: o cabeçalho continua aceito para o bot. A chave abaixo é o que resolve.
- **Chave de API entre bot e backend** (segredo compartilhado num cabeçalho).
- **Quem pode usar o bot** (lista de liberados) — o usuário decidiu tratar depois, junto com a criação de contas.
- **Limite de uso (rate limit):** qualquer pessoa que achar o bot pode se cadastrar e gastar a cota do Gemini (cada mensagem faz até 3 chamadas).
- **Limite de tamanho da requisição:** o Tomcat não limita corpo JSON; o maior campo legítimo é a foto (até 14 milhões de caracteres em base64).

### Achados da revisão de segurança de 02/11/2026 ainda abertos
- **Mensagens processadas uma por vez:** o `bot.start()` do grammY é sequencial; uma chamada à IA (até ~90 s) segura as mensagens de todo mundo. Solução: `@grammyjs/runner` + `sequentialize` por chat.
- **Telefone pode aparecer no log:** o handler de `DataIntegrityViolationException` loga a causa do Postgres, que inclui o valor duplicado. A checagem de número já usado antes evita o caso comum; só uma corrida chega lá.
- **`.env` com permissão 644** (legível por outros usuários da máquina): `chmod 600 bot/.env backend/.env`.
- **Actions fixadas por versão principal** (`@v7`), não por SHA: aceitável enquanto o CI não tem segredos; trocar por SHA quando entrar o CD.
- **Baixo risco:** data vinda da IA sem limite (pode cair em 1900 ou 2100); tipo da imagem não é conferido com o conteúdo (o Gemini recusa o que não for imagem); comparação de nome de cartão por "contém" (um cartão chamado "C" casa com qualquer texto com "c").

### Decisões em aberto
- **Dashboard por data da compra ou por fatura:** hoje soma por `occurred_on`; o banco já guarda `billing_month` para a visão por fatura.
- **Recibos no Supabase Storage:** coluna `expenses.receipt_path` existe, upload não implementado (exigiria bucket privado + service role key).
- **Deploy** (onde hospedar backend e bot).

### Melhorias pequenas anotadas
- As 3 tentativas ao Gemini cabem em cerca de 5 s. Em 29/12/2026 um 503 durou mais que isso e a pessoa recebeu "IA sobrecarregada"; reenviar logo depois funcionou. Avaliar esperas maiores.
- Geração de recorrentes cobre só o mês atual (se o app ficar fora do ar um mês inteiro, aquele mês não é gerado retroativamente).
- Uma mensagem de gasto enviada antes do cadastro é descartada (o bot cadastra e pede o número; a pessoa reenvia).
- A legenda de uma foto de recibo é ignorada (poderia virar dica para a IA).
- Pedidos em linguagem natural além de registrar gasto ("quanto gastei esse mês?", "apaga o último gasto") — ideia do usuário de manter tudo por conversa, sem menus.

---

## Histórico de PRs

### PR #16 — Data das mensagens atrasadas (`fix/late-message-dates`) — aberto em 30/12/2026
- Um gasto enviado às 23h com o Penny desligado, e processado na manhã seguinte, entrava com a data do processamento. O bot agora manda `sentAt` (o `date` da mensagem do Telegram), e o backend usa esse dia como "hoje" para a IA e para a data padrão. Vale para texto e foto.
- `sentAt` é opcional; horário à frente do servidor não é aceito (vale o relógio do servidor); formato inválido responde 400.
- 9 testes novos no backend (`LateMessageTest`, 181 no total) e 3 do bot passaram a exigir o horário. Rodada vermelha antes da correção; 6 erros plantados, todos pegos.
- **Ponta a ponta:** código real do bot, Gemini real e banco descartável. Mensagem das 23h do dia 29 processada às 10h17 do dia 30 ficou no dia 29, e "almoço ontem" foi para o dia 28.

### PR #15 — Detalhes do resumo (`fix/panel-summary-details`) — mergeado em 30/12/2026 12:53 UTC
- Só apareceram com os dados reais do usuário, que não tem orçamentos nem gastos em novembro:
  - a fatura esticava na largura toda; agora o histórico de seis meses ocupa o lugar dos orçamentos, e o cartão tem largura máxima;
  - a legenda mostrava linha cheia em mês futuro (o gráfico é pontilhado) e citava o mês passado mesmo sem linha dele.
- **Lição:** os dados fictícios eram ricos demais. Conferir também uma conta com pouca coisa cadastrada.
- 5 testes novos (670 no painel).

### PR #14 — Identidade visual do painel (`feat/panel-identity`) — mergeado em 29/12/2026 21:47 UTC
- **Referências visitadas:** Copilot Money (curva de gasto contra o ideal), Family (mascotes e molas), Mercury (centavos pequenos), Cash App e Revolut (blocos de cor), !Boring Software (objetos táteis), Opal (dígitos que rolam). Do Dribbble ficou o que evitar: grade de cartões iguais com roscas.
- **O que mudou:** todas as telas, o login e os estados de carregar, falhar e vazio. Mascote recortado da logo em camadas (corpo, moeda e rosto em SVG).
- **Backend:** `/api/dashboard` ganhou `daily`, `previousDaily` e `history`, com 4 testes em `DashboardChartsTest`.
- **nginx:** `font-src 'self'` na CSP e gzip nos arquivos de `/assets/` (o JavaScript cai de 460 KB para 151 KB).
- **Erros achados pelos testes e pelo olho:** tela em branco com `motion/react-m`; o mês da fatura vem como data completa e a parcela do mês atual não contava; arrastar uma moeda com força atirava as outras para fora do cofre; Penny piscando na tela de erro; fonte embutida que a CSP bloquearia; arrastar uma moeda no instante em que ela aparecia contava como clique (apareceu como falha intermitente e ganhou teste determinístico).
- **Revisão independente** (agente que não escreveu o código, medindo no Chrome): 12 pontos, todos tratados. Os principais: botão do login ilegível com o mouse em cima, animação do cofre que podia rodar sem fim, "Sair" fora de alcance em janela baixa, Penny dizendo "tudo sob controle" junto de "gastou mais do que recebeu", gráfico inacessível por toque e leitor de tela, e testes que não olhavam os valores.
- **Provas:** painel com 665 testes (53 novos), backend com 172. 32 erros plantados: os testes deixaram passar 3 (dois da física, uma proteção redundante que saiu, e o dia da virada no mês passado, que ganhou verificação); hoje todos são pegos.
- **Extremos no navegador:** conta vazia, R$ 9.999.999.999,99, nomes sem espaço, 24 categorias, 9 cartões, 99 parcelas e um gasto fixo em cada dia do mês, de 320 a 1360 px. O número grande encolhe para caber, e acima de 24 parcelas as moedas viram uma barra.

### PR #13 — Restante do painel (`feat/panel-remaining`) — mergeado em 29/12/2026 20:38 UTC
- Criar gasto (à vista ou parcelado) e as páginas de rendas, cartões, fatura, parcelamentos, recorrentes e metas; categorias de renda na página de categorias.
- **Backend:** a regra de manter o item removido ao editar, que o PR #12 trouxe para gastos, agora vale para rendas e recorrentes. Antes, não dava nem para pausar um gasto fixo cujo cartão tinha sido removido. 4 testes em `RemovedItemsEditingTest`.
- Peças comuns para as próximas telas: `useActions`, `useMonth`, `ConfirmDelete`, `Items`, `Results`, `lib/validate.ts` e `lib/options.ts`; as telas de gastos e categorias passaram a usá-las.
- Testes primeiro: especificação, rodada vermelha (215 de 261 falhando; os outros já eram de telas prontas) e revisão independente com 20 pontos, todos tratados. O painel foi de 350 para 612 testes; o backend, de 164 para 168.
- A revisão mostrou que os dados de teste escondiam erros: valores sem centavos, o falso devolvendo itens removidos sem ninguém pedir, o alvo sempre em primeiro na lista e nenhum caso de tempo esgotado na criação.
- 66 bugs plantados: 64 pegos de primeira; os outros dois viraram testes novos.
- Conferido no navegador com a imagem de produção e o backend de verdade: 100 em 3x virou 33,33 + 33,33 + 33,34, pausar gasto fixo de cartão removido, meta mantendo o valor guardado. Lá apareceram dois defeitos, corrigidos: "Categorias" sumia do menu em janela média, e a coluna "Valor" ficava sem título na fatura.

### PR #12 — Gastos e categorias no painel (`feat/panel-expenses`) — mergeado em 29/12/2026 19:58 UTC
- Páginas `/gastos` e `/categorias`, com menu no topo e `react-router`. O mês do resumo também passou para o endereço.
- **Backend, `PUT /api/expenses/{id}`:** editar só a descrição recalculava a fatura pelo fechamento atual do cartão e podia mover o gasto de fatura sem aviso, contra a decisão de nov/2026. Agora só recalcula se o cartão ou a data mudarem. Gasto com categoria ou cartão removido também não podia ser salvo sem trocar os dois; agora pode mantê-los. 8 testes em `ExpenseEditingTest`.
- Testes primeiro: especificação, rodada vermelha e revisão independente. O painel foi de 161 para 350 testes; o backend, de 156 para 164.
- A revisão achou um defeito no código (cartão criado pelo bot com o painel aberto aparecia como "Sem cartão" na edição) e lacunas nos testes: Esc que o navegador fecharia sozinho, excluir o item errado depois de cancelar outro, cor de uma categoria vazando para a nova, orçamento zero virando vazio, 401 em cada gravação e o botão voltar depois de filtrar.
- 51 bugs plantados, 50 pegos.

### PR #11 — Base do painel (`feat/panel-base`) — mergeado em 29/12/2026 18:46 UTC
- `panel/` novo: React 19 + Vite 8 + TypeScript, login em duas etapas e dashboard do mês. O backend não mudou.
- Proxy de `/api` no Vite e no nginx, os dois removendo `X-Telegram-User-Id`. Serviço `panel` no Compose em `127.0.0.1:8081`; job `panel` e checagem do proxy no job `docker`.
- Testes primeiro: especificação, 145 testes, rodada vermelha (140 falhando; os outros 5 só conferem o fuso dos testes e a parte do proxy já configurada) e revisão independente. Ficaram 161 testes.
- A revisão achou lacunas nos testes, corrigidas: respostas atrasadas de erro e 401 (só o sucesso era testado), resposta da conta anterior chegando com outra pessoa dentro, "Voltar ao mês atual" sobrando no mês atual, contagem de 60 s por ticks, 0,6% virando 1% e prazo que não cobria o corpo da resposta.
- 44 bugs plantados, 43 pegos; o que escapou era uma checagem repetida no código, que foi retirada. No job `docker`, tirar a remoção do cabeçalho do nginx faz o passo novo falhar.
- Conferido no navegador com a imagem de produção, Postgres descartável e Telegram falso: login, código errado, recarregar, troca de mês, saldo negativo, mês vazio, conta sem nome nem cartão, backend fora do ar e de volta, sessão apagada no banco, saída, celular e tema escuro.
- Achado no navegador: a falha ao sair mostrava a mesma mensagem do dashboard e continuava na tela; agora diz "Você continua conectado" e some ao navegar.

### PR #10 — CI sobe a imagem do backend (`ci/start-backend-image`) — mergeado em 29/12/2026
- O job `docker` só construía a imagem. Agora também sobe a do backend com um banco vazio e sem `BOT_TOKEN`, espera o healthcheck e confere as rotas do painel sem credencial. Conferido com um bug plantado (`BOT_TOKEN` obrigatório): os testes passavam, o passo novo barra.
- Era para entrar no PR #9, que foi mergeado antes: enviar mudança em `.github/workflows/` exige a permissão `workflow` no `gh` (`gh auth refresh -h github.com -s workflow`).

### PR #9 — Login do painel no backend (`feat/panel-login`) — mergeado em 29/12/2026 16:49 UTC
- Rotas `POST /api/auth/code`, `/verify` e `/logout`; migration **V4** (`login_codes`, `panel_sessions`, com RLS); envio pela Bot API (`TelegramLoginCodeSender`); cookie de sessão aceito em todas as rotas do usuário, com prioridade sobre o cabeçalho.
- Escolhas feitas na implementação (o desenho não definia): 60 s entre pedidos e 5 por hora; sessão fixa de 30 dias; HMAC do código com chave derivada do `BOT_TOKEN`; mesma resposta para código errado, vencido ou usado.
- **Mudanças de comportamento:** sem cookie e sem cabeçalho agora é 401 `NOT_AUTHENTICATED` (antes 400 `MISSING_HEADER`); `PUT /api/me/phone` só aceita o cabeçalho do bot. O bot não precisou mudar.
- Testes primeiro: especificação com 36 regras; 52 testes novos (156 no total); rodada vermelha contra esqueleto; 28 bugs plantados, todos pegos.
- A revisão independente achou lacunas reais, corrigidas: janela da hora fixa em vez de deslizante, repetição do envio após timeout (o servidor falso atendia um por vez e escondia), cookie velho impedindo novo login, código no log em caso de falha, segredo do hash não ligado à configuração e concorrência passando por sorte.
- Conferência na imagem Docker com Postgres descartável e Telegram falso: fluxo completo, sem segredos no log, e a aplicação sobe sem `BOT_TOKEN` (só o login responde `TELEGRAM_UNAVAILABLE`).
- **Teste real (29/12/2026):** código entregue em cerca de 2 s; entrada, recusa de código errado, antigo e repetido, e logout; dashboard, gastos, cartões e parcelas idênticos pela sessão e pelo cabeçalho do bot; no Chrome, com um proxy local que remove o cabeçalho, o cookie sobrevive a recarregar a página, não é visível ao JavaScript e o cabeçalho forjado não entra. O bot continuou normal; o gasto de teste foi apagado.

### PR #8 — Limite e dia inválido do cartão (`fix/credit-card-limit-and-day`) — mergeado em 03/12/2026 20:40 UTC
- Origem: teste manual no Telegram real. "limite de 3000" deixava o cartão sem limite, e "fecha dia 40" respondia "faltou o dia de fechamento" em vez de dia inválido.
- Diagnóstico com chamadas diretas ao Gemini usando o mesmo prompt e schema do backend: o backend estava certo. A IA **omitia** o campo `creditLimit` de vez em quando (na mesma frase, uma vez veio 3000 e outra o campo nem apareceu) e devolvia `null` para "dia 40" porque o prompt pedia "de 1 a 31".
- Correção só no `GeminiExpenseClassifier`: todos os campos do schema de texto passaram a ser `required` (com `nullable`), e o prompt pede os dias exatamente como o usuário escreveu, deixando a validação para o backend (`INVALID_CREDIT_CARD_DAY`, que já existia).
- Testes primeiro: 3 testes novos no `GeminiExpenseClassifierTest` (104 no total). Dois falharam antes da correção. O terceiro (dia fora do intervalo chega intacto ao backend) já passava e ficou de guarda. Bugs plantados (só parte dos campos obrigatória; só o fechamento corrigido no prompt) foram pegos.
- Conferência no Gemini real: 6 de 6 rodadas com limite e "dia 40" corretos; gastos, parcelas e cadastro incompleto continuam iguais. No Telegram real: limite salvo e exibido, "dia 40" com a mensagem de dia inválido.

### PR #7 — Cartão de crédito pelo bot (`feat/credit-card-via-bot`) — mergeado em 03/11/2026 01:34 UTC
- Decisões do usuário: frase livre (sem conversa guiada); nome repetido atualiza os dias; compra que cita cartão não cadastrado é recusada com instrução.
- Backend: `POST /api/messages/text` substitui `/api/expenses/text` e responde `{ type, expense | creditCard }`; `MessageService` decide pelo tipo que a IA devolve (`ClassifiedMessage`: gasto, cartão ou não entendido). Erros novos: `CREDIT_CARD_DETAILS_MISSING`, `INVALID_CREDIT_CARD_DAY`, `CREDIT_CARD_NOT_REGISTERED`, `MESSAGE_NOT_UNDERSTOOD`. A mensagem de parcelado sem cartão ensina a cadastrar pelo bot.
- Gemini: no texto, `kind` + campos do cartão, e `creditCard` como texto livre; na foto, schema igual ao de antes (cartão restrito aos cadastrados, ignorado se não bater).
- Bot: rota nova, respostas "Cartão cadastrado!" e "Cartão atualizado!", e dica de cadastro de cartão nas mensagens de boas-vindas.
- Testes primeiro: especificação com 22 regras; 25 testes novos no backend (101 no total) e 12 no bot (49); revisão por um agente independente que só viu a especificação e os testes (achou buracos reais, nenhum teste errado); rodada vermelha contra um esqueleto só com tipos; 12 bugs plantados no backend e 5 no bot, todos pegos.
- Testes antigos migrados para a rota nova (`$.x` → `$.expense.x`); dois mudaram de comportamento por decisão do usuário (cartão de outra pessoa ou removido agora é recusado, não mais salvo sem cartão).

### PR #6 — Revisão de segurança e suíte de testes (`test/security-and-test-suite`) — mergeado em 03/11/2026 01:09 UTC
- Revisão de backend, bot, Docker, CI e histórico do Git: nenhum segredo commitado; `npm audit` limpo depois de atualizar o `diff` (dependência de desenvolvimento do `ts-node`).
- Correções: backend publicado só em `127.0.0.1:8080` (antes aberto para a rede, sem login); bot só em conversa privada (em grupo mostrava os gastos para todos); 405, 415 e 500 no formato padrão, com o 500 sem detalhes internos; valor gigante vindo da IA → `AMOUNT_TOO_LARGE` (antes virava 409 `DATA_CONFLICT`); `X-Telegram-User-Id` 0 ou negativo → `INVALID_HEADER`; timeout de 30 s no download da foto.
- Backend: 26 testes novos (76 no total) em `TenantIsolationTest`, `RequestHardeningTest`, `AiOutputHandlingTest`, `PlatformSecurityTest` e `GeminiExpenseClassifierTest`.
- Bot: testes com `node:test` (`npm test`, 37 testes) em `bot/test/`; o job `bot` do CI passou a rodar os testes.
- Checagem com bugs plantados: 6 no backend (filtro por usuário removido em gasto e em cartão, header ≤ 0 aceito, sem tratamento de 500, sem limite de valor, chave do Gemini na URL) e 1 no bot (sem filtro de conversa privada). Todos pegos pelos testes.

### PR #5 — CI no GitHub Actions (`ci/github-actions`) — mergeado em 19/10/2026 02:08 UTC
- `.github/workflows/ci.yml`: jobs paralelos `backend` (`./mvnw -B -ntp verify`, relatórios do Surefire como artefato em caso de falha), `bot` (`npm ci` + `npm run build`) e `docker` (build das imagens), em PR, push na `main` e execução manual.
- Sem segredos; `permissions: contents: read`; cancela runs antigos do mesmo PR (mas não os da `main`).
- Selo de CI e seção "Integração contínua" no README.
- Proteção da `main`: exige `backend`, `bot` e `docker` verdes; sem review obrigatório; admin pode fazer bypass.

### PR #4 — Integração do bot + telefone obrigatório (`feat/bot-integration`) — mergeado em 19/10/2026 02:04 UTC
- Backend: migration **V3** (`users.phone_number`, E.164, único), `PUT /api/me/phone` com normalização, regra `PHONE_NUMBER_REQUIRED` nas rotas de gasto do bot, 6 testes novos (50 no total).
- Bot: cliente HTTP real (`ApiError` com `status`/`code`, timeout de 90s), cadastro no `/start` com pedido de telefone e explicação do motivo (login no painel sem senha), botão nativo de compartilhar contato, recusa de contato de outra pessoa, gastos por texto e foto, mensagens centralizadas em `messages.ts` (fim do `formatarGasto` duplicado), `createBot()` separado do entrypoint, desligamento limpo no `SIGTERM`.
- Validação: simulador com `bot.handleUpdate` cobrindo 13 cenários (cadastro, contato próprio/alheio, gasto simples, parcelado, cartão, sem valor, comando inexistente, foto) contra backend + Supabase + Gemini reais; usuário fictício `999999002` apagado no fim.

### PR #3 — Backend completo integrado ao banco (`feat/backend-core`) — mergeado em 14/10/2026 02:26 UTC
- Entidades JPA e repositórios para as 10 tabelas; `ddl-auto=validate` confirma que batem com o schema.
- Fluxo do bot: cadastro idempotente com categorias padrão (acentos corrigidos: Saúde, Educação, Serviços), gasto por texto e por foto, parcelamento no cartão detectado pela IA, fallback para "Outros".
- API do painel: categorias (gasto/renda), gastos (listagem paginada com filtros), rendas, cartões + fatura do mês, parcelamentos, recorrências, metas, dashboard.
- Geração automática de recorrentes (hora em hora + na subida); migration **V2** adiciona `last_generated_month` para não recriar lançamento apagado.
- Gemini: categorias e cartões do usuário como enum no schema, data no fuso do usuário, chave no cabeçalho, timeout, nova tentativa em 429/5xx.
- Erros padronizados `{ code, message, fields? }`; validação com mensagens em português.
- 44 testes (unitários + integração com Testcontainers); dois bugs plantados de propósito foram pegos pelos testes (checagem de que os testes realmente testam).
- Smoke test ao vivo no Supabase com usuário fictício `999999001`, apagado em seguida.

### PR #2 — Schema do banco no Supabase (`feat/database-schema`) — mergeado em 14/10/2026 02:23 UTC
- Supabase escolhido como Postgres gerenciado; acesso só pelo backend.
- `V1__create_initial_schema.sql` com as 10 tabelas, constraints e índices; RLS em tudo; callback `afterMigrate.sql` para o RLS da tabela do Flyway.
- `compose.yaml` com `env_file` em `format: raw`.
- **Incidente:** a senha do banco apareceu em texto puro na conversa (erro ao exibir a estrutura do `DB_URL`); a senha foi resetada no Supabase. Regra desde então: nunca imprimir valores do `.env`.

### PR #1 — Docker e limpeza (`chore/docker-and-cleanup`) — mergeado em 14/10/2026 01:24 UTC
- Removidas sobras (package.json da raiz, Dockerfile/.dockerignore de template, `.gitignore` de Visual Studio, `logs/` de um MCP).
- Dockerfiles multi-stage por serviço + `compose.yaml`; Actuator para healthcheck.
- Modelo do Gemini trocado para `gemini-flash-lite-latest`.
- Todos os comentários removidos do código (pedido do usuário).
- Configurado `attribution` vazio em `~/.claude/settings.json` (commits sem coautoria do Claude).

---

## Armadilhas e lições

- **Gemini (13/10/2026):** linha Flash principal com 503 constante; Flash-Lite estável; Pro e 3.1-pro sem cota no plano gratuito (429); linha 2.5 bloqueada para chaves novas (404); Gemma 4 com erro 500. Reavaliar se o Lite começar a falhar.
- **Validar `.env` sem expor segredos:** script Python que imprime só OK/FALHA; separar URL pelo **último** `@`; cuidado com `$` e `\`.
- **Supabase:** usar o Session pooler; muitas falhas de senha seguidas podem bloquear o IP — parar o backend na hora.
- **Testes de integração exigem Docker rodando** (Testcontainers). Rodar com `cd backend && ./mvnw test` (~1 min).
- **Smoke test ao vivo:** usar um `telegram_user_id` fictício e apagar o usuário no fim (`delete from users where telegram_user_id = ...` remove tudo em cascata).
- **Testar o bot sem o Telegram:** `createBot(token, { botInfo })` + `bot.api.config.use(...)` para capturar `sendMessage`/`getFile` + `bot.handleUpdate(update)` com mensagens fabricadas; interceptar o `fetch` de `api.telegram.org/file/` para devolver uma imagem local. Funciona com token falso, sem conflitar com o bot real rodando. Desde o PR #6 isso está pronto em `bot/test/support/ambiente.ts`.
- **Conferir se o teste testa:** desfazer a correção (plantar o bug), ver o teste falhar e restaurar. Usado nos PRs #3, #6 e #7. Rodar bugs que atingem testes diferentes juntos e separar os que se sobrepõem, para um não esconder o outro.
- **`jsonPath(...).doesNotExist()` passa com campo `null`:** para checar que o campo não aparece, usar `body(...).has(...)`.
- **Forçar um 500 em teste do backend:** apagar a categoria "Outros" do usuário direto no banco (`JdbcTemplate`) e fazer a IA falsa devolver uma categoria desconhecida.
- **CORS no MockMvc:** sem configuração de CORS, o preflight de outra origem recebe 403 sem `Access-Control-Allow-Origin` (padrão do Spring, e é o que queremos).
- **`node --test` com glob:** o padrão vai entre aspas no script (`"build-test/test/**/*.test.js"`) para o Node expandir, não o shell.
- **Plugins da Cloud Humans desligados neste projeto** (18/10/2026): `.claude/settings.local.json` (local, fora do Git) com `syncClaudeAiPlugins: false`, `syncClaudeAiSkills: false` e `disableClaudeAiConnectors: true`. Vale só para sessões nesta pasta; os projetos do trabalho seguem iguais. O hook do plugin `ch-engineering` ligava um monitor de comentários de PR que é inútil aqui (ignora comentários do próprio usuário). O app desktop ignora essas chaves (conferido em 20/10 e 02/11/2026): os plugins continuam carregados, então o Claude simplesmente não usa nada deles neste projeto.
- **Imagem de recibo para teste:** `qlmanage -t -s 900 -o <dir> recibo.txt` gera um PNG a partir de um texto (macOS).
- **PR empilhado:** se o PR de base for mergeado sem apagar o branch, o GitHub não redireciona o PR de cima para a `main`; conferir com `gh pr view <n> --json baseRefName` e corrigir com `gh pr edit <n> --base main`.
- **Shell do usuário é fish**, mas os comandos do Claude rodam em zsh: em zsh, `$var:...` é tratado como modificador; usar `${var}`.
- **Python da máquina sem certificados raiz** (SSL falha em `urllib`): usar `curl` para chamadas HTTPS em scripts.
- **Supabase gratuito pausa o projeto** depois de cerca de uma semana parado (aconteceu entre 03/11 e 03/12/2026). Sintoma: backend `unhealthy` com `(ENOTFOUND) tenant/user postgres.<ref> not found`, e o endereço `*.supabase.co` não responde. Parar os containers e pedir ao usuário que clique em Restore project no painel do Supabase; os dados voltam intactos (o limite é 90 dias pausado).
- **Cota gratuita do Gemini Flash-Lite: 15 requisições por minuto.** Rodadas de diagnóstico seguidas esbarram nela (429).
- **Diagnosticar a IA sem mexer no código:** montar o mesmo corpo (prompt + `responseSchema`) num script Python, chamar com `curl` e a chave no cabeçalho lida do `backend/.env` sem imprimir. Rodar várias vezes: a saída varia entre chamadas.
- **Teste manual no Telegram Web (Chrome do usuário):** texto pelo campo de mensagem; foto colando a imagem (`osascript -e 'set the clipboard to (read (POSIX file "<png>") as «class PNGf»)'` + `cmd+v`), porque os `input type=file` escondidos não abrem o envio.
- **Do shell do Claude, `curl 127.0.0.1:8080` pode não conectar** (sandbox; em 29/12/2026 conectou): se falhar, chamar a API de dentro da rede do Compose com `docker compose exec -T bot wget -qO- --header "X-Telegram-User-Id: <id>" http://backend:8080/api/...`.

---

## Ambiente
- macOS com Docker Desktop e Node (imagem Docker usa Node 24 LTS e Java 21). **Em 29/12/2026 a máquina estava sem JDK**; os testes do backend rodam num container, a partir da raiz do repositório:
  ```bash
  docker run --rm -v "$PWD/backend":/app -v penny-m2:/root/.m2 -v /var/run/docker.sock:/var/run/docker.sock -e TESTCONTAINERS_HOST_OVERRIDE=host.docker.internal -w /app eclipse-temurin:21-jdk ./mvnw -B test
  ```
- Supabase: Postgres 17.11, região `us-east-1`, conexão via Session pooler.
- Repositório: `github.com/paulogosik/penny`, branch principal `main`, trabalho em branches + PR mergeado pelo usuário.
