# Evidências — endpoints fora do SLO

**SLO (todos os endpoints):** latência média ≤ 400 ms · erros de aplicação ≤ 1 %.
**Ferramenta:** k6 v2.4.0 · **Alvo:** `http://localhost:3000` (API reiniciada antes da execução) · **Execução:** `k6 run main.js` completa (modelo fechado 20 VUs + modelo aberto até 30 iter/s ≈ 90–120 req/s).
Dashboard da execução: [../k6/reports/dashboard.html](../k6/reports/dashboard.html) · Saída do console: [../k6/reports/run-output.txt](../k6/reports/run-output.txt).

## Resumo

| # | Endpoint | Problema | Métrica medida | SLO | Resultado |
|---|---|---|---|---|---|
| 1 | `GET /search/products` | Latência | `http_req_duration{endpoint:search_products}` avg | ≤ 400 ms | **1,51 s** (med 2,00 s, p95 2,01 s) ✗ |
| 2 | `GET /products` | Latência | `http_req_duration{endpoint:products_list}` avg | ≤ 400 ms | **638 ms** (med 800 ms, p95 808 ms) ✗ |
| 3 | `POST /orders` | Erros | `http_req_failed{endpoint:orders_create}` | ≤ 1 % | **30,1 %** (41 de 136 → HTTP 503) ✗ |

Demais endpoints dentro do SLO na mesma execução (ex.: `products_detail` 0,46 ms, `cart_add` 1,51 ms, `auth_login` 4,9 ms, `orders_list` 56 ms / 0 % erros).
O k6 terminou com exit code 99 (execução de 5m20s, 10.116 requests): `thresholds on metrics 'checkout_success_rate, http_req_duration, http_req_duration{endpoint:products_list}, http_req_duration{endpoint:search_products}, http_req_failed{endpoint:orders_create}' have been crossed`.

## Como o problema aparece (comportamento dependente do throughput)

Com a API ociosa, os mesmos endpoints respondem em ~55 ms sem erro. A degradação só surge com o aumento de requisições/s,
o que justifica o uso de **modelo aberto** (throughput fixo) para expô-la. Prova com requests manuais — [evidencia-curl.txt](evidencia-curl.txt):

```
### BASELINE (API ociosa)
GET /products?page=1&limit=20     HTTP 200  tempo=0.058s
GET /search/products?q=notebook   HTTP 200  tempo=0.055s
POST /orders                      HTTP 201  tempo=0.055s

### SOB CARGA (~120 req/s do k6 rodando em paralelo)
GET /products?page=1&limit=20     HTTP 200  tempo=2.509s / 0.806s / 0.812s
GET /search/products?q=notebook   HTTP 200  tempo=2.010s / 2.011s / 2.007s
POST /orders                      HTTP 503  body={"error":"Falha temporária ao processar a solicitação"}   (6 de 6)
```

## Print do dashboard da execução

![Overview do web dashboard do k6](img/dashboard-overview.png)

Linha do tempo da execução (12:19–12:24):

- **12:19–12:21, modelo fechado (até 20 VUs):** a taxa de falhas (curva roxa do primeiro gráfico) sobe para até ~8 % do total de requests. São os HTTP 503 do `POST /orders`, único endpoint de escrita de pedido. A latência continua baixa.
- **12:22–12:24, modelo aberto (até 30 iterações/s ≈ 90 req/s):** a duração p95 salta para ~2 s e a média para ~800 ms. São o `GET /search/products` e o `GET /products`. A taxa de falhas fica em 0 %, porque esse cenário só faz leituras.

## Trechos do código do teste

Thresholds com o SLO, aplicados a cada endpoint por meio da tag `endpoint` ([options.js](../k6/src/config/options.js)):

```js
const thresholds = {
  http_req_duration: ['avg<400'],
  http_req_failed: ['rate<0.01'],
  checks: ['rate>0.99'],
  checkout_success_rate: ['rate>0.99'],
  order_creation_duration: ['avg<400'],
};
for (const endpoint of ENDPOINTS) {
  thresholds[`http_req_duration{endpoint:${endpoint}}`] = ['avg<400'];
  thresholds[`http_req_failed{endpoint:${endpoint}}`] = ['rate<0.01'];
}
```

Requests aos endpoints com problema ([catalog.js](../k6/src/flows/catalog.js) e [checkout.js](../k6/src/flows/checkout.js)):

```js
export function listProducts() {
  const page = randomInt(1, 20);
  const res = request('GET', '/products', { endpoint: 'products_list', query: `page=${page}&limit=20` });
  ...
}

export function searchProducts() {
  const q = pick(searchTerms);
  const res = request('GET', '/search/products', { endpoint: 'search_products', query: `q=${encodeURIComponent(q)}&limit=10` });
  ...
}

export function createOrder(token) {
  const res = request('POST', '/orders', { token, endpoint: 'orders_create' });
  orderCreationDuration.add(res.timings.duration);
  const ok = check(res, {
    'order create: status 201': (r) => r.status === 201,
    'order create: status PENDING': (r) => r.status === 201 && r.json('status') === 'PENDING',
  });
  checkoutSuccessRate.add(ok);
  ...
}
```

Contagem de erros 5xx da aplicação, separados dos erros que o próprio teste poderia causar ([api.js](../k6/src/lib/api.js)):

```js
const res = http.request(method, url, body ? JSON.stringify(body) : null, params);
if (res.status >= 500) apiServerErrors.add(1, { endpoint });
```

Na execução, `api_server_errors_5xx` = 41 = total de falhas de `http_req_failed`. Portanto todas as falhas foram erros da aplicação (503) e nenhuma foi causada por requisição inválida do teste.

## 1. `GET /search/products` — latência

- **Request do teste:** `GET /search/products?q=<termo>&limit=10` ([catalog.js](../k6/src/flows/catalog.js) `searchProducts()`, tag `endpoint:search_products`).
- **Métricas (execução completa):** avg 1,51 s · mediana 2,00 s · p90 2,01 s · max 2,01 s (3.131 requests). Erros: 0 %.
- **Padrão:** degrau abrupto. Com a API ociosa responde em ~55 ms; sob carga passa a responder em ~2 s fixos. A mediana de 2 s mostra que a maioria das requisições caiu no estado degradado.

## 2. `GET /products` — latência

- **Request do teste:** `GET /products?page=<1-20>&limit=20` (`listProducts()`, tag `endpoint:products_list`).
- **Métricas:** avg 638 ms · mediana 800 ms · p95 808 ms · max 818 ms (3.131 requests). Erros: 0 %.
- **Padrão:** degradação que cresce com a vazão. Com a API ociosa responde em ~55 ms; no patamar do teste a maioria das respostas ficou em ~800 ms, e nas requests manuais sob carga chegou a 2,5 s.

## 3. `POST /orders` — taxa de erro

- **Request do teste:** `POST /orders` com `Authorization: Bearer <token do login>` após `POST /cart/items` ([checkout.js](../k6/src/flows/checkout.js) `createOrder()`, tag `endpoint:orders_create`).
- **Resposta de erro:** `HTTP 503` · `{"error":"Falha temporária ao processar a solicitação"}` (a requisição é válida: carrinho preenchido e token válido; o mesmo POST retorna 201 com a API ociosa). A falha só aparece com a API recebendo mais requisições por segundo.
- **Métricas:** `http_req_failed{endpoint:orders_create}` = **30,14 %** (41 ✗ / 95 ✓) · `checkout_success_rate` = 69,85 % (métrica customizada) · `api_server_errors_5xx` = 41 · checks `order create: status 201` com 69 % de sucesso.
- Obs.: a latência desse endpoint é boa (avg 56 ms); o desvio é só de erros.

## Reprodução

```bash
cd api-ref && npm start                          # reiniciar a API para resetar o estado
cd k6 && k6 run main.js                          # ou: k6 run -e SCENARIO=open -e OPEN_PEAK_RATE=40 main.js
```
