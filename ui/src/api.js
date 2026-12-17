// Địa chỉ API: mặc định cùng nguồn (/api/v1). Có thể đặt VITE_API_BASE khi chạy riêng.
const BASE = import.meta.env.VITE_API_BASE || '/api/v1';

export const getToken = () => localStorage.getItem('token');
export const setToken = (t) => localStorage.setItem('token', t);
export const clearToken = () => localStorage.removeItem('token');

let onUnauthorized = () => {};
export const setUnauthorizedHandler = (fn) => { onUnauthorized = fn; };

export class ApiError extends Error {
  constructor(message, { status, code, details }) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function api(path, { method = 'GET', body } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  if (getToken()) headers.Authorization = `Bearer ${getToken()}`;
  const storeId = localStorage.getItem('storeId'); // cửa hàng đang làm việc, chọn ở thanh trên
  if (storeId) headers['X-Store-Id'] = storeId;

  let res;
  try {
    res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  } catch {
    throw new ApiError('Không kết nối được máy chủ', { status: 0 });
  }
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const e = json.error || {};
    if (res.status === 401 && path !== '/auth/login') onUnauthorized();
    throw new ApiError(e.message || 'Có lỗi xảy ra', { status: res.status, code: e.code, details: e.details });
  }
  return json;
}
