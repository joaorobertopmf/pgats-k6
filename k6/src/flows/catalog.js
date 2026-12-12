import { check } from 'k6';
import { request } from '../lib/api.js';
import { newProduct, pick, randomInt, searchTerms } from '../lib/data.js';
import { productsCreated } from '../lib/metrics.js';

export function listProducts() {
  const page = randomInt(1, 20);
  const res = request('GET', '/products', { endpoint: 'products_list', query: `page=${page}&limit=20` });
  check(res, {
    'products: status 200': (r) => r.status === 200,
    'products: lista não vazia': (r) => r.status === 200 && r.json('items').length > 0,
  });
  return res;
}

export function searchProducts() {
  const q = pick(searchTerms);
  const res = request('GET', '/search/products', { endpoint: 'search_products', query: `q=${encodeURIComponent(q)}&limit=10` });
  check(res, { 'search: status 200': (r) => r.status === 200 });
  return res;
}

export function productDetail(id) {
  const res = request('GET', `/products/${id}`, { endpoint: 'products_detail' });
  check(res, {
    'product detail: status 200': (r) => r.status === 200,
    'product detail: id confere': (r) => r.status === 200 && r.json('id') === id,
  });
  return res;
}

export function createProduct(adminToken) {
  const res = request('POST', '/products', { body: newProduct(randomInt(1, 50)), token: adminToken, endpoint: 'products_create' });
  const ok = check(res, { 'product create: status 201': (r) => r.status === 201 });
  if (ok) productsCreated.add(1);
  return res;
}
