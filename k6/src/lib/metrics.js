import { Counter, Rate, Trend } from 'k6/metrics';

export const orderCreationDuration = new Trend('order_creation_duration', true);
export const checkoutSuccessRate = new Rate('checkout_success_rate');
export const ordersCreated = new Counter('orders_created');
export const apiServerErrors = new Counter('api_server_errors_5xx');
export const productsCreated = new Counter('products_created');
export const usersRegistered = new Counter('users_registered');
