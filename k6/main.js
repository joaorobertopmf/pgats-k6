import http from 'k6/http';
import { fail } from 'k6';
import { textSummary } from 'https://jslib.k6.io/k6-summary/0.1.0/index.js';
import { ADMIN_EMAIL, ADMIN_PASSWORD, BASE_URL } from './src/config/env.js';
import { options as testOptions } from './src/config/options.js';
import { closedModelUser } from './src/scenarios/closedModel.js';
import { openModelArrival } from './src/scenarios/openModel.js';

export const options = testOptions;
export { closedModelUser, openModelArrival };

export function setup() {
  const status = http.get(`${BASE_URL}/status`);
  if (status.status !== 200) fail(`API indisponível em ${BASE_URL} (status ${status.status})`);

  const login = http.post(`${BASE_URL}/auth/login`, JSON.stringify({ email: ADMIN_EMAIL, password: ADMIN_PASSWORD }), {
    headers: { 'Content-Type': 'application/json' },
  });
  if (login.status !== 200) fail(`Login do admin falhou (status ${login.status})`);
  return { adminToken: login.json('token') };
}

export function handleSummary(data) {
  return {
    stdout: textSummary(data, { indent: ' ', enableColors: false }),
    'reports/summary.json': JSON.stringify(data, null, 2),
  };
}
