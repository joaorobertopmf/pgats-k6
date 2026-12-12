import http from 'k6/http';
import { BASE_URL } from '../config/env.js';
import { apiServerErrors } from './metrics.js';

const JSON_HEADERS = { 'Content-Type': 'application/json' };

export function authHeaders(token) {
  return { ...JSON_HEADERS, Authorization: `Bearer ${token}` };
}

export function request(method, path, { body, token, endpoint, query } = {}) {
  const url = `${BASE_URL}${path}${query ? `?${query}` : ''}`;
  const params = {
    headers: token ? authHeaders(token) : JSON_HEADERS,
    tags: { endpoint },
  };
  const res = http.request(method, url, body ? JSON.stringify(body) : null, params);
  if (res.status >= 500) apiServerErrors.add(1, { endpoint });
  return res;
}
