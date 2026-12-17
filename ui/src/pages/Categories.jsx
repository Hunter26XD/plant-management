import CrudPage from '../CrudPage.jsx';
import { ActiveBadge } from '../components.jsx';

const cfg = {
  title: 'Danh mục', singular: 'danh mục', path: '/categories', perm: 'category', scoped: true,
  columns: [
    { key: 'name', label: 'Tên' },
    { key: 'description', label: 'Mô tả' },
    { key: 'plantCount', label: 'Số cây' },
    { key: 'accessoryCount', label: 'Phụ kiện' },
    { key: 'active', label: 'Trạng thái', render: (r) => <ActiveBadge active={r.active} /> },
  ],
  fields: [
    { name: 'name', label: 'Tên danh mục' },
    { name: 'description', label: 'Mô tả', type: 'textarea', nullable: true },
    { name: 'active', label: 'Đang sử dụng', type: 'checkbox' },
  ],
  filters: [{ name: 'active', label: 'Trạng thái', options: [['', 'Tất cả'], ['true', 'Đang dùng'], ['false', 'Ngưng']] }],
};

export default function Categories() {
  return <CrudPage cfg={cfg} />;
}
