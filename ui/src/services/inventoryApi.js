import { api } from '../api.js';

const queryString = (params = {}) => {
  const query = new URLSearchParams();
  Object.entries(params).forEach(([key, value]) => {
    if (value !== undefined && value !== null && value !== '') query.set(key, value);
  });
  const value = query.toString();
  return value ? `?${value}` : '';
};

export const inventoryApi = {
  getItems: (params) => api(`/inventory/items${queryString(params)}`),
  getStock: (params) => api(`/inventory/stock${queryString(params)}`),
  getReceipts: (params) => api(`/inventory/receipts${queryString(params)}`),
  getReceipt: (id) => api(`/inventory/receipts/${id}`),
  createReceipt: (body) => api('/inventory/receipts', { method: 'POST', body }),
  updateReceipt: (id, body) => api(`/inventory/receipts/${id}`, { method: 'PATCH', body }),
  deleteReceipt: (id) => api(`/inventory/receipts/${id}`, { method: 'DELETE' }),
  confirmReceipt: (id) => api(`/inventory/receipts/${id}/confirm`, { method: 'POST' }),
};
