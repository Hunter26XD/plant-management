import { api } from '../api.js';
import CrudPage from '../CrudPage.jsx';
import { useStore } from '../store.jsx';

const cfg = {
  title: 'Cửa hàng và chi nhánh', singular: 'cửa hàng', path: '/stores', perm: 'store', scoped: false,
  columns: [
    { key: 'name', label: 'Tên', render: (r) => <>{r.isBranch && <span className="indent">└ </span>}{r.name}</> },
    { key: 'type', label: 'Loại', render: (r) => (r.isBranch ? `Chi nhánh của ${r.parentName}` : 'Cửa hàng chính') },
    { key: 'address', label: 'Địa chỉ' },
    { key: 'phone', label: 'Điện thoại' },
    { key: 'status', label: 'Trạng thái', render: (r) => <span className={`badge ${r.status === 'active' ? '' : 'locked'}`}>{r.status === 'active' ? 'Hoạt động' : 'Tạm ngưng'}</span> },
  ],
  fields: [
    { name: 'name', label: 'Tên' },
    { name: 'address', label: 'Địa chỉ', nullable: true },
    { name: 'phone', label: 'Điện thoại', nullable: true },
    { name: 'parentId', label: 'Thuộc cửa hàng chính', type: 'select', loader: 'parents', numeric: true, nullable: true,
      createOnly: true, emptyLabel: '— Cửa hàng chính (không thuộc cửa hàng nào) —' },
    { name: 'status', label: 'Trạng thái', type: 'select', editOnly: true,
      options: [{ value: 'active', label: 'Hoạt động' }, { value: 'suspended', label: 'Tạm ngưng' }] },
  ],
  loaders: {
    parents: () => api('/stores?pageSize=100').then((r) => r.data.filter((s) => !s.isBranch).map((s) => ({ value: s.id, label: s.name }))),
  },
};

export default function Stores() {
  const { refreshStores } = useStore();
  return <CrudPage cfg={cfg} onChanged={refreshStores} />; // cập nhật luôn ô chọn cửa hàng ở thanh trên
}
