import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { api } from '../api.js';
import CrudPage from '../CrudPage.jsx';
import { ActiveBadge, fmtMoney } from '../components.jsx';
import { useAuth } from '../auth.jsx';
import { useStore } from '../store.jsx';

const variantsConfig = (plantId) => ({
  title: 'Biến thể', singular: 'biến thể', path: `/plants/${plantId}/variants`, perm: 'plant', scoped: true,
  columns: [
    { key: 'sku', label: 'Mã SKU' },
    { key: 'name', label: 'Tên biến thể' },
    { key: 'price', label: 'Giá', render: (r) => fmtMoney(r.price) },
    { key: 'active', label: 'Trạng thái', render: (r) => <ActiveBadge active={r.active} /> },
  ],
  fields: [
    { name: 'sku', label: 'Mã SKU' },
    { name: 'name', label: 'Tên biến thể (ví dụ: chậu sứ 15cm)' },
    { name: 'price', label: 'Giá (đồng)', type: 'number', default: '0' },
    { name: 'active', label: 'Đang bán', type: 'checkbox' },
  ],
});

export default function PlantDetail() {
  const { id } = useParams();
  const { canStore } = useAuth();
  const { storeId } = useStore();
  const [plant, setPlant] = useState(null);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);
  const cfg = useMemo(() => variantsConfig(id), [id]);
  const allowed = canStore('plant:read');

  useEffect(() => {
    if (!allowed || !storeId) return;
    setError('');
    api('/plants/' + id).then((r) => setPlant(r.data)).catch((e) => { setPlant(null); setError(e.message); });
  }, [allowed, storeId, id, reloadKey]);

  if (!allowed) return <div className="card">Bạn không có quyền xem trang này.</div>;
  if (error) return <div className="card"><div className="form-err">{error}</div><Link to="/plants">Quay lại</Link></div>;
  if (!plant) return <div className="card">Đang tải...</div>;

  return (
    <>
      <p><Link to="/plants">&larr; Danh sách cây</Link></p>
      <div className="card">
        <h1>{plant.name} <ActiveBadge active={plant.active} /></h1>
        <p className="muted">Danh mục: {plant.categoryName || 'chưa phân loại'}</p>
        {plant.description && <p>{plant.description}</p>}
      </div>
      <CrudPage cfg={cfg} embedded onChanged={() => setReloadKey((k) => k + 1)} />
    </>
  );
}
