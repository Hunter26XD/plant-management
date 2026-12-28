import { useCallback, useEffect, useState } from 'react';
import { getSalesOrders, cancelSale } from '../../services/salesApi.js';
import { fmtMoney } from '../../components.jsx';
import { useAuth } from '../../auth.jsx';

export default function OrderList({ version, onCancelled }) {
  const { canStore } = useAuth();
  const [orders, setOrders] = useState([]);
  const [confirmId, setConfirmId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(() => getSalesOrders()
    .then(({ data }) => setOrders(data))
    .catch((e) => setError(e.message)), []);
  useEffect(() => { load(); }, [load, version]);

  const cancel = async (id) => {
    setBusy(true);
    setError('');
    try {
      await cancelSale(id);
      onCancelled();
    } catch (e) {
      setError(e.message);
    } finally {
      setConfirmId(null);
      setBusy(false);
      load();
    }
  };

  return (
    <section className="card">
      <h2>Đơn gần đây</h2>
      {error && <div className="form-err">{error}</div>}
      {!orders.length ? <p className="muted">Chưa có đơn hàng.</p> : orders.map((o) => (
        <div className="bar" key={o.id}>
          <span><strong>{o.code}</strong> · {fmtMoney(o.totalAmount)} · {o.status === 'completed' ? 'Đã thanh toán' : 'Đã hủy'}</span>
          {o.status === 'completed' && canStore('sales:cancel') && (confirmId === o.id
            ? <span>
                <button disabled={busy} onClick={() => cancel(o.id)}>Xác nhận hủy</button>{' '}
                <button className="link" disabled={busy} onClick={() => setConfirmId(null)}>Không</button>
              </span>
            : <button className="link" onClick={() => setConfirmId(o.id)}>Hủy đơn</button>)}
        </div>
      ))}
    </section>
  );
}
