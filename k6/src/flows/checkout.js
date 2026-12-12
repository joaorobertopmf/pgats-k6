import { check } from 'k6';
import { request } from '../lib/api.js';
import { randomInt, thinkTime } from '../lib/data.js';
import { checkoutSuccessRate, orderCreationDuration, ordersCreated } from '../lib/metrics.js';

export function addToCart(token, productId, quantity = 1) {
  const res = request('POST', '/cart/items', { body: { productId, quantity }, token, endpoint: 'cart_add' });
  return check(res, { 'cart add: status 201': (r) => r.status === 201 });
}

export function createOrder(token) {
  const res = request('POST', '/orders', { token, endpoint: 'orders_create' });
  orderCreationDuration.add(res.timings.duration);
  const ok = check(res, {
    'order create: status 201': (r) => r.status === 201,
    'order create: status PENDING': (r) => r.status === 201 && r.json('status') === 'PENDING',
  });
  checkoutSuccessRate.add(ok);
  if (ok) ordersCreated.add(1);
  return res;
}

export function listOrders(token) {
  const res = request('GET', '/orders', { token, endpoint: 'orders_list' });
  check(res, { 'orders list: status 200': (r) => r.status === 200 });
  return res;
}

export function checkout(token) {
  const items = randomInt(1, 3);
  let added = 0;
  for (let i = 0; i < items; i++) {
    if (addToCart(token, randomInt(1, 5000), randomInt(1, 2))) added++;
    thinkTime();
  }
  if (added === 0) return;
  createOrder(token);
  thinkTime();
  listOrders(token);
}
