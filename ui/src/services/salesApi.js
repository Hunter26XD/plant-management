import { api } from '../api.js';

export const getSalesItems = (q = '') => api(`/sales/items${q ? `?q=${encodeURIComponent(q)}` : ''}`);
export const checkoutSale = (body) => api('/sales/checkout', { method: 'POST', body });
export const getSalesOrders = () => api('/sales/orders');
export const cancelSale = (id) => api(`/sales/orders/${id}/cancel`, { method: 'POST' });
