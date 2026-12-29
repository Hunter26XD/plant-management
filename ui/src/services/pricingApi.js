import { api } from '../api.js';

export const getRules = () => api('/pricing-rules');
export const createRule = (body) => api('/pricing-rules', { method: 'POST', body });
export const getQuote = (body) => api('/pricing/quote', { method: 'POST', body });
