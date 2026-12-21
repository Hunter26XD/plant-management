import { Link } from 'react-router-dom';
import CrudPage from '../CrudPage.jsx';
import { fmtMoney } from '../components.jsx';

export const ReceiptStatus = ({ status }) => (
  <span className={`badge ${status === 'confirmed' ? '' : 'draft'}`}>{status === 'confirmed' ? 'Đã nhập kho' : 'Nháp'}</span>
);

const cfg = {
  title: 'Phiếu nhập kho', singular: 'phiếu nhập', path: '/inventory/receipts', perm: 'inventory', scoped: true,
  readOnly: true, createTo: '/inventory/receipts/new', createPerm: 'inventory:import', createLabel: 'Tạo phiếu nhập',
  columns: [
    { key: 'code', label: 'Mã phiếu', render: (r) => <Link to={`/inventory/receipts/${r.id}`}>{r.code}</Link> },
    { key: 'supplier', label: 'Nhà cung cấp', render: (r) => r.supplier || '—' },
    { key: 'itemCount', label: 'Mặt hàng' },
    { key: 'totalQuantity', label: 'Tổng SL' },
    { key: 'totalAmount', label: 'Tổng tiền', render: (r) => fmtMoney(r.totalAmount) },
    { key: 'status', label: 'Trạng thái', render: (r) => <ReceiptStatus status={r.status} /> },
    { key: 'createdByName', label: 'Người tạo', render: (r) => r.createdByName || '—' },
  ],
  filters: [{ name: 'status', label: 'Trạng thái', options: [['', 'Tất cả'], ['draft', 'Nháp'], ['confirmed', 'Đã nhập kho']] }],
};

export default function Receipts() {
  return <CrudPage cfg={cfg} />;
}
