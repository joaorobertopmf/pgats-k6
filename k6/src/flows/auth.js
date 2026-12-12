import { check } from 'k6';
import { request } from '../lib/api.js';
import { newUser } from '../lib/data.js';
import { usersRegistered } from '../lib/metrics.js';

export function login(email, password) {
  const res = request('POST', '/auth/login', { body: { email, password }, endpoint: 'auth_login' });
  const ok = check(res, {
    'login: status 200': (r) => r.status === 200,
    'login: devolve token': (r) => r.status === 200 && !!r.json('token'),
  });
  return ok ? res.json('token') : null;
}

export function registerAndLogin() {
  const user = newUser();
  const res = request('POST', '/auth/register', { body: user, endpoint: 'auth_register' });
  const ok = check(res, { 'register: status 201': (r) => r.status === 201 });
  if (!ok) return null;
  usersRegistered.add(1);
  return login(user.email, user.password);
}
