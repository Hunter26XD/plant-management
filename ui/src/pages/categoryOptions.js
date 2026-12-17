import { api } from '../api.js';

// Danh sách danh mục của cửa hàng đang làm việc, dùng cho ô chọn danh mục
export const loadCategoryOptions = () =>
  api('/categories?pageSize=100').then((r) => r.data.map((c) => ({ value: c.id, label: c.name })));
