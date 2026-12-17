import { Link } from 'react-router-dom';
import CrudPage from '../CrudPage.jsx';
import { ActiveBadge } from '../components.jsx';
import { loadCategoryOptions } from './categoryOptions.js';

const cfg = {
  title: 'Cây cảnh', singular: 'cây', path: '/plants', perm: 'plant', scoped: true,
  columns: [
    { key: 'name', label: 'Tên cây', render: (r) => <Link to={`/plants/${r.id}`}>{r.name}</Link> },
    { key: 'categoryName', label: 'Danh mục', render: (r) => r.categoryName || '—' },
    { key: 'variantCount', label: 'Biến thể' },
    { key: 'active', label: 'Trạng thái', render: (r) => <ActiveBadge active={r.active} /> },
  ],
  fields: [
    { name: 'name', label: 'Tên cây' },
    { name: 'categoryId', label: 'Danh mục', type: 'select', loader: 'categories', numeric: true, nullable: true },
    { name: 'description', label: 'Mô tả', type: 'textarea', nullable: true },
    { name: 'active', label: 'Đang bán', type: 'checkbox' },
  ],
  filters: [{ name: 'active', label: 'Trạng thái', options: [['', 'Tất cả'], ['true', 'Đang bán'], ['false', 'Ngưng']] }],
  loaders: { categories: loadCategoryOptions },
};

export default function Plants() {
  return <CrudPage cfg={cfg} />;
}
