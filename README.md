# Desafio de Testes de Performance com k6 — E-commerce Performance Lab API

Projeto de teste de carga com **k6** sobre a API de eCommerce disponibilizada na disciplina
([tiagotaq/ecommerce_performance_lab_api](https://github.com/tiagotaq/ecommerce_performance_lab_api)).

O teste simula usuários navegando no catálogo, buscando produtos, autenticando, montando carrinho e fechando pedidos,
sob dois modelos de carga (fechado e aberto), validando o SLO da API: **latência média ≤ 400 ms** e **erros ≤ 1 %**.

> Bônus: o teste encontrou **3 endpoints** fora do SLO (`GET /search/products`, `GET /products`, `POST /orders`). Evidências em [docs/EVIDENCIAS-BONUS.md](docs/EVIDENCIAS-BONUS.md).
> Dashboard de uma execução: [k6/reports/dashboard.html](k6/reports/dashboard.html).

## Como executar

Pré-requisitos: [k6](https://grafana.com/docs/k6/latest/set-up/install-k6/) ≥ 0.49 (web dashboard), Node.js ≥ 18 e acesso à internet (o `handleSummary` importa `k6-summary` de `jslib.k6.io`).

```bash
# 1) subir a API (terminal 1)
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api api-ref
cd api-ref && npm install && npm start        # http://localhost:3000

# 2) rodar o teste (terminal 2) - execução completa (~5,5 min): modelo fechado, depois modelo aberto
cd k6
k6 run main.js

# com web dashboard + relatório HTML exportado
K6_WEB_DASHBOARD=true K6_WEB_DASHBOARD_EXPORT=reports/dashboard.html k6 run main.js
# PowerShell:
# $env:K6_WEB_DASHBOARD="true"; $env:K6_WEB_DASHBOARD_EXPORT="reports/dashboard.html"; k6 run main.js
```

Reinicie a API antes de cada execução (dados em memória: estoque e pedidos acumulam).

### Variáveis de ambiente (`-e NOME=valor`)

| Variável | Padrão | Descrição |
|---|---|---|
| `BASE_URL` | `http://localhost:3000` | URL da API |
| `SCENARIO` | `all` | `all` (fechado → aberto), `closed` ou `open` |
| `CLOSED_PEAK_VUS` | `20` | Pico de VUs do modelo fechado |
| `OPEN_PEAK_RATE` | `30` | Pico de iterações/s do modelo aberto |
| `TIME_SCALE` | `1` | Multiplicador das durações (`0.15` = smoke rápido) |
| `THINK_MIN` / `THINK_MAX` | `1` / `3` | Think time em segundos |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | `admin@ecommerce.local` / `123456` | Credenciais do admin (setup) |

Exemplos: `k6 run -e SCENARIO=open -e OPEN_PEAK_RATE=60 main.js` · `k6 run -e TIME_SCALE=0.15 -e CLOSED_PEAK_VUS=5 -e OPEN_PEAK_RATE=5 main.js` (smoke).

## Estrutura

```
k6/
├── main.js                     # entrypoint: options, setup(), handleSummary()
├── data/
│   ├── users.json              # massa de teste (clientes semeados pela API)
│   └── search-terms.json       # termos de busca
├── src/
│   ├── config/env.js           # variáveis de ambiente
│   ├── config/options.js       # cenários (stages), thresholds
│   ├── lib/api.js              # wrapper HTTP (tags, contagem de 5xx)
│   ├── lib/data.js             # SharedArray, think time, geração de dados únicos
│   ├── lib/metrics.js          # métricas customizadas
│   ├── flows/{auth,catalog,checkout}.js   # fluxos de negócio reutilizáveis
│   └── scenarios/{closedModel,openModel}.js
└── reports/                    # dashboard.html, summary.json, saída do console
docs/EVIDENCIAS-BONUS.md        # endpoints fora do SLO
```

## Onde cada conceito foi aplicado

| # | Conceito | Onde | Como |
|---|---|---|---|
| 1 | **Rampup e Rampdown (stages)** | [k6/src/config/options.js](k6/src/config/options.js) | Ambos os cenários usam `stages`: sobe a 50 % do pico (30 s) → 100 % (30 s) → patamar (60 s) → desce a 0 (30 s). |
| 2 | **Think Time (sleep)** | [k6/src/lib/data.js](k6/src/lib/data.js) `thinkTime()` | `sleep()` aleatório entre `THINK_MIN` e `THINK_MAX`; chamado entre cada passo em [closedModel.js](k6/src/scenarios/closedModel.js) e [checkout.js](k6/src/flows/checkout.js). |
| 3 | **Checks** | [k6/src/flows/*.js](k6/src/flows) | `check()` em toda resposta (status, token presente, lista não vazia, id confere, pedido `PENDING`). |
| 4 | **Thresholds** | [k6/src/config/options.js](k6/src/config/options.js) | SLO global (`http_req_duration avg<400`, `http_req_failed rate<0.01`, `checks rate>0.99`) + thresholds **por endpoint** via sub-métricas com tag (`http_req_duration{endpoint:search_products}`) e das métricas customizadas. |
| 5 | **Geração dinâmica de dados** | [k6/src/lib/data.js](k6/src/lib/data.js) `newUser()`, `newProduct()`, `uniqueId()` | E-mail/nome/produto únicos com `VU + iteração + timestamp + aleatório`; usados em `POST /auth/register` ([auth.js](k6/src/flows/auth.js)) e `POST /products` ([catalog.js](k6/src/flows/catalog.js)). |
| 6 | **Reaproveitamento de dados de outra request** | [auth.js](k6/src/flows/auth.js) `login()` → [checkout.js](k6/src/flows/checkout.js) | O `token` da resposta de `/auth/login` é extraído (`res.json('token')`) e enviado como `Authorization: Bearer` no carrinho e pedidos. |
| 7 | **Variáveis de ambiente** | [k6/src/config/env.js](k6/src/config/env.js) | `__ENV.BASE_URL`, `SCENARIO`, `CLOSED_PEAK_VUS`, `OPEN_PEAK_RATE`, `TIME_SCALE`, think time e credenciais, todos com default. |
| 8 | **Massa de dados externa com SharedArray (Data Driven)** | [k6/src/lib/data.js](k6/src/lib/data.js) | `SharedArray` carrega `data/users.json` e `data/search-terms.json` uma única vez. Cada VU usa um cliente fixo do arquivo (`users[(__VU - 1) % users.length]`, em `closedModel.js`), para que dois VUs não dividam o mesmo carrinho; cada busca sorteia um termo (`catalog.js`). |
| 9 | **Função `setup`** | [k6/main.js](k6/main.js) `setup()` | Valida `GET /status`, autentica o admin uma vez e devolve `{ adminToken }`, recebido como argumento pelos VUs (usado em `POST /products`). |
| 10 | **Métricas customizadas** | [k6/src/lib/metrics.js](k6/src/lib/metrics.js) | `Trend order_creation_duration`, `Rate checkout_success_rate`, `Counter orders_created`, `api_server_errors_5xx` (com tag de endpoint), `products_created`, `users_registered`. Duas têm threshold. |
| 11 | **Modelo fechado (VUs)** | [options.js](k6/src/config/options.js) `closed_model` + [closedModel.js](k6/src/scenarios/closedModel.js) | Executor `ramping-vus`: carga definida por nº de usuários virtuais; cada VU executa o fluxo completo (login/cadastro → navegação → carrinho → pedido). |
| 12 | **Modelo aberto (throughput)** | [options.js](k6/src/config/options.js) `open_model` + [openModel.js](k6/src/scenarios/openModel.js) | Executor `ramping-arrival-rate`: define iterações/s (cada uma = 3 requests de catálogo), independente do tempo de resposta; `maxVUs` 400 absorve a lentidão. |
| 13 | **Modularização** | árvore `k6/src/` | Config, lib (api/dados/métricas), flows por domínio e scenarios separados; `main.js` só orquestra. |

Também: tags `endpoint` em todas as requests ([lib/api.js](k6/src/lib/api.js)) permitem medir cada rota contra o SLO; `handleSummary` grava `reports/summary.json`.

## Resultado esperado

O teste **falha de propósito nos thresholds** dos endpoints problemáticos da API (exit code 99): é o comportamento desejado,
pois comprova o desvio do SLO. Detalhes e números em [docs/EVIDENCIAS-BONUS.md](docs/EVIDENCIAS-BONUS.md).
