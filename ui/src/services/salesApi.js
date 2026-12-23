import { api } from '../api.js';

export const getSalesItems = (q = '') => api(`/sales/items${q ? `?q=${encodeURIComponent(q)}` : ''}`);
export const getPosSession = () => api('/sales/session');
export const savePosSession = (body) => api('/sales/session', { method: 'PUT', body });
export const resetPosSession = (sessionId) => api('/sales/session', { method: 'DELETE', body: { sessionId } });
export const checkoutSale = (body) => api('/sales/session/checkout', { method: 'POST', body });
export const getSalesOrders = () => api('/sales/orders');
export const cancelSale = (id) => api(`/sales/orders/${id}/cancel`, { method: 'POST' });
