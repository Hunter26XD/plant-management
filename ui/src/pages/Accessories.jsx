import CrudPage from '../CrudPage.jsx';
import { ActiveBadge, fmtMoney } from '../components.jsx';
import { loadCategoryOptions } from './categoryOptions.js';

const cfg = {
  title: 'Phụ kiện', singular: 'phụ kiện', path: '/accessories', perm: 'accessory', scoped: true,
  columns: [
    { key: 'name', label: 'Tên phụ kiện' },
    { key: 'categoryName', label: 'Danh mục', render: (r) => r.categoryName || '—' },
    { key: 'price', label: 'Giá', render: (r) => fmtMoney(r.price) },
    { key: 'unit', label: 'Đơn vị' },
    { key: 'active', label: 'Trạng thái', render: (r) => <ActiveBadge active={r.active} /> },
  ],
  fields: [
    { name: 'name', label: 'Tên phụ kiện' },
    { name: 'categoryId', label: 'Danh mục', type: 'select', loader: 'categories', numeric: true, nullable: true },
    { name: 'price', label: 'Giá (đồng)', type: 'number', default: '0' },
    { name: 'unit', label: 'Đơn vị', default: 'cái' },
    { name: 'description', label: 'Mô tả', type: 'textarea', nullable: true },
    { name: 'active', label: 'Đang bán', type: 'checkbox' },
  ],
  filters: [{ name: 'active', label: 'Trạng thái', options: [['', 'Tất cả'], ['true', 'Đang bán'], ['false', 'Ngưng']] }],
  loaders: { categories: loadCategoryOptions },
};

export default function Accessories() {
  return <CrudPage cfg={cfg} />;
}
