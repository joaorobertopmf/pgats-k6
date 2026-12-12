export const BASE_URL = __ENV.BASE_URL || 'http://localhost:3000';
export const SCENARIO = (__ENV.SCENARIO || 'all').toLowerCase();
export const ADMIN_EMAIL = __ENV.ADMIN_EMAIL || 'admin@ecommerce.local';
export const ADMIN_PASSWORD = __ENV.ADMIN_PASSWORD || '123456';

export const TIME_SCALE = Number(__ENV.TIME_SCALE || 1);
export const CLOSED_PEAK_VUS = Number(__ENV.CLOSED_PEAK_VUS || 20);
export const OPEN_PEAK_RATE = Number(__ENV.OPEN_PEAK_RATE || 30);
export const THINK_MIN = Number(__ENV.THINK_MIN || 1);
export const THINK_MAX = Number(__ENV.THINK_MAX || 3);
