import { sleep } from 'k6';
import { SharedArray } from 'k6/data';
import { THINK_MAX, THINK_MIN } from '../config/env.js';

export const users = new SharedArray('users', () => JSON.parse(open('../../data/users.json')));
export const searchTerms = new SharedArray('searchTerms', () => JSON.parse(open('../../data/search-terms.json')));

export const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
export const randomInt = (min, max) => Math.floor(Math.random() * (max - min + 1)) + min;

export function thinkTime() {
  sleep(THINK_MIN + Math.random() * (THINK_MAX - THINK_MIN));
}

export function uniqueId() {
  return `${__VU}-${__ITER}-${Date.now()}-${Math.floor(Math.random() * 1e6)}`;
}

export function newUser() {
  const id = uniqueId();
  return { name: `Perf User ${id}`, email: `perf.${id}@loadtest.local`, password: 'Senha@123456' };
}

export function newProduct(categoryId) {
  const id = uniqueId();
  return {
    name: `Produto Perf ${id}`,
    description: 'Produto gerado dinamicamente pelo teste de carga',
    categoryId,
    price: Number((10 + Math.random() * 990).toFixed(2)),
    stock: randomInt(50, 500),
  };
}
