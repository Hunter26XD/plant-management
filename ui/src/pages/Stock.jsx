import CrudPage from '../CrudPage.jsx';
import { fmtDate } from '../components.jsx';

const cfg = {
  title: 'Tồn kho', singular: 'mặt hàng', path: '/inventory/stock', perm: 'inventory', scoped: true, readOnly: true,
  columns: [
    { key: 'name', label: 'Mặt hàng', render: (r) => <>{r.name} {r.sku && <span className="muted">({r.sku})</span>}</> },
    { key: 'itemType', label: 'Loại', render: (r) => (r.itemType === 'variant' ? 'Cây (biến thể)' : 'Phụ kiện') },
    { key: 'quantity', label: 'Tồn kho', render: (r) => `${r.quantity}${r.unit ? ` ${r.unit}` : ''}` },
    { key: 'updatedAt', label: 'Cập nhật', render: (r) => fmtDate(r.updatedAt) },
  ],
  filters: [{ name: 'type', label: 'Loại', options: [['', 'Tất cả'], ['variant', 'Cây (biến thể)'], ['accessory', 'Phụ kiện']] }],
};

export default function Stock() {
  return <CrudPage cfg={cfg} />;
}
