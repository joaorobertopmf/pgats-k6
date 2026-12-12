import { login, registerAndLogin } from '../flows/auth.js';
import { createProduct, listProducts, productDetail, searchProducts } from '../flows/catalog.js';
import { checkout } from '../flows/checkout.js';
import { randomInt, thinkTime, users } from '../lib/data.js';

const NEW_USER_RATIO = 0.2;
const PRODUCT_CREATION_RATIO = 0.1;

function authenticate() {
  if (Math.random() < NEW_USER_RATIO) return registerAndLogin();
  const user = users[(__VU - 1) % users.length];
  return login(user.email, user.password);
}

export function closedModelUser(setupData) {
  const token = authenticate();
  thinkTime();
  if (!token) return;

  listProducts();
  thinkTime();
  searchProducts();
  thinkTime();
  productDetail(randomInt(1, 5000));
  thinkTime();

  checkout(token);

  if (Math.random() < PRODUCT_CREATION_RATIO) createProduct(setupData.adminToken);
  thinkTime();
}
