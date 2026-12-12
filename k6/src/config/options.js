import { CLOSED_PEAK_VUS, OPEN_PEAK_RATE, SCENARIO, TIME_SCALE } from './env.js';

const scaled = (seconds) => Math.max(1, Math.round(seconds * TIME_SCALE));
const t = (seconds) => `${scaled(seconds)}s`;
const totalSeconds = (stages) => stages.reduce((sum, s) => sum + parseInt(s.duration, 10), 0);

const PAUSE_BETWEEN_SCENARIOS = 20;

const closedStages = [
  { duration: t(30), target: Math.round(CLOSED_PEAK_VUS / 2) },
  { duration: t(30), target: CLOSED_PEAK_VUS },
  { duration: t(60), target: CLOSED_PEAK_VUS },
  { duration: t(30), target: 0 },
];

const openStages = [
  { duration: t(30), target: Math.round(OPEN_PEAK_RATE / 3) },
  { duration: t(30), target: OPEN_PEAK_RATE },
  { duration: t(60), target: OPEN_PEAK_RATE },
  { duration: t(30), target: 0 },
];

const closedScenario = {
  executor: 'ramping-vus',
  exec: 'closedModelUser',
  startVUs: 0,
  stages: closedStages,
  gracefulRampDown: '10s',
};

const openScenario = {
  executor: 'ramping-arrival-rate',
  exec: 'openModelArrival',
  startTime: SCENARIO === 'all' ? `${totalSeconds(closedStages) + scaled(PAUSE_BETWEEN_SCENARIOS)}s` : '0s',
  startRate: 2,
  timeUnit: '1s',
  preAllocatedVUs: 50,
  maxVUs: 400,
  stages: openStages,
  gracefulStop: '30s',
};

export const scenarios = {
  ...(SCENARIO === 'all' || SCENARIO === 'closed' ? { closed_model: closedScenario } : {}),
  ...(SCENARIO === 'all' || SCENARIO === 'open' ? { open_model: openScenario } : {}),
};

export const ENDPOINTS = [
  'auth_register', 'auth_login', 'products_list', 'products_detail', 'products_create',
  'search_products', 'cart_add', 'orders_create', 'orders_list',
];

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

export const options = {
  scenarios,
  thresholds,
  summaryTrendStats: ['avg', 'min', 'med', 'p(90)', 'p(95)', 'max'],
};
