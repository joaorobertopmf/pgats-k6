import { listProducts, productDetail, searchProducts } from '../flows/catalog.js';
import { randomInt } from '../lib/data.js';

export function openModelArrival() {
  listProducts();
  searchProducts();
  productDetail(randomInt(1, 5000));
}
