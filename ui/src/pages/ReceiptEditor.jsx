// Tạo, sửa, xem và xác nhận một phiếu nhập kho. Quyền quyết định nút nào hiện ra:
//   inventory:import  tạo phiếu, sửa phiếu nháp của mình
//   inventory:confirm xác nhận nhập kho, sửa hoặc xóa phiếu nháp của bất kỳ ai
// (API vẫn kiểm tra lại, giao diện chỉ ẩn hiện cho tiện.)
import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Denied, Field, FormError, TextArea, fmtDate, fmtMoney } from '../components.jsx';
import { useFormSubmit } from '../hooks.js';
import { useStore } from '../store.jsx';
import { useToast } from '../toast.jsx';
import { ReceiptStatus } from './Receipts.jsx';

const lineKey = (type, id) => `${type === 'variant' ? 'v' : 'a'}${id}`;
const toLine = (it) => ({
  key: it.variantId ? lineKey('variant', it.variantId) : lineKey('accessory', it.accessoryId),
  variantId: it.variantId, accessoryId: it.accessoryId, name: it.name, sku: it.sku, unit: it.unit,
  quantity: String(it.quantity), unitCost: String(it.unitCost),
});
const snapshotOf = (supplier, note, lines) =>
  JSON.stringify([supplier, note, lines.map((l) => [l.key, l.quantity, l.unitCost])]);

// Ô tìm và chọn mặt hàng từ danh mục của cửa hàng (và cửa hàng chính nếu là chi nhánh)
function ItemPicker({ takenKeys, onPick }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  useEffect(() => {
    let stale = false;
    api(`/inventory/items?q=${encodeURIComponent(q)}`).then((r) => { if (!stale) setResults(r.data); }).catch(() => {});
    return () => { stale = true; };
  }, [q]);

  return (
    <div className="picker">
      <Field label="Tìm mặt hàng để thêm vào phiếu" name="itemSearch" value={q} placeholder="Tên cây, SKU hoặc phụ kiện"
        onChange={(e) => setQ(e.target.value)} />
      <div className="picker-list">
        {results.length === 0 && <span className="muted">Không có mặt hàng phù hợp.</span>}
        {results.map((r) => {
          const key = lineKey(r.itemType, r.itemId);
          return (
            <button type="button" className="pick" key={key} disabled={takenKeys.has(key)} onClick={() => onPick(r)}>
              <span>{r.name} <small>{r.sku || r.unit}</small></span>
              <small>{fmtMoney(r.price)}</small>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function Editor({ id }) {
  const isNew = !id;
  const nav = useNavigate();
  const { me, canStore } = useAuth();
  const { storeId, store } = useStore();
  const toast = useToast();
  const form = useFormSubmit();
  const [receipt, setReceipt] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [supplier, setSupplier] = useState('');
  const [note, setNote] = useState('');
  const [lines, setLines] = useState([]);
  const allowed = isNew ? canStore('inventory:import') : canStore('inventory:read');

  const fill = useCallback((data) => {
    setReceipt(data);
    setSupplier(data.supplier || '');
    setNote(data.note || '');
    setLines(data.items.map(toLine));
  }, []);

  useEffect(() => {
    if (!allowed || !storeId) return;
    setLoadError('');
    setReceipt(null);
    if (isNew) { setSupplier(''); setNote(''); setLines([]); return; }
    api(`/inventory/receipts/${id}`).then((r) => fill(r.data)).catch((e) => setLoadError(e.message));
  }, [allowed, storeId, id, isNew, fill]);

  if (!allowed) return <Denied />;
  if (loadError) return <div className="card"><div className="form-err">{loadError}</div><Link to="/inventory/receipts">Quay lại</Link></div>;
  if (!isNew && !receipt) return <div className="card">Đang tải...</div>;

  // ----- Quyền trên phiếu này -----
  const isDraft = isNew || receipt.status === 'draft';
  const isMine = !isNew && receipt.createdBy === me.account.id;
  const canConfirmPerm = canStore('inventory:confirm');
  const editable = isDraft && (isNew ? canStore('inventory:import') : canConfirmPerm || (canStore('inventory:import') && isMine));
  const dirty = isNew ? lines.length > 0 : snapshotOf(supplier, note, lines) !== snapshotOf(receipt.supplier || '', receipt.note || '', receipt.items.map(toLine));
  const totalQty = lines.reduce((s, l) => s + (Number(l.quantity) || 0), 0);
  const totalAmount = lines.reduce((s, l) => s + (Number(l.quantity) || 0) * (Number(l.unitCost) || 0), 0);

  const setLine = (key, field, value) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, [field]: value } : l)));
  const addLine = (item) => setLines((ls) => [...ls, {
    key: lineKey(item.itemType, item.itemId), variantId: item.itemType === 'variant' ? item.itemId : null,
    accessoryId: item.itemType === 'accessory' ? item.itemId : null, name: item.name, sku: item.sku, unit: item.unit,
    quantity: '1', unitCost: '',
  }]);

  const save = () => form.run(async () => {
    const body = {
      supplier, note,
      items: lines.map((l) => ({
        ...(l.variantId ? { variantId: l.variantId } : { accessoryId: l.accessoryId }),
        quantity: Number(l.quantity), unitCost: l.unitCost === '' ? 0 : Number(l.unitCost),
      })),
    };
    if (isNew) {
      const { data } = await api('/inventory/receipts', { method: 'POST', body });
      toast('Đã lưu phiếu nháp');
      nav(`/inventory/receipts/${data.id}`);
    } else {
      const { data } = await api(`/inventory/receipts/${id}`, { method: 'PATCH', body });
      fill(data);
      toast('Đã lưu phiếu nháp');
    }
  });

  const confirm = async () => {
    if (!window.confirm('Xác nhận nhập kho? Tồn kho sẽ được cộng ngay và phiếu không sửa được nữa.')) return;
    try {
      const { data } = await api(`/inventory/receipts/${id}/confirm`, { method: 'POST' });
      fill(data);
      toast('Đã nhập kho');
    } catch (err) { toast(err.message); }
  };
  const remove = async () => {
    if (!window.confirm(`Xóa phiếu nháp ${receipt.code}?`)) return;
    try {
      await api(`/inventory/receipts/${id}`, { method: 'DELETE' });
      toast('Đã xóa phiếu');
      nav('/inventory/receipts');
    } catch (err) { toast(err.message); }
  };

  const takenKeys = new Set(lines.map((l) => l.key));
  return (
    <>
      <p><Link to="/inventory/receipts">&larr; Danh sách phiếu nhập</Link></p>
      <div className="card">
        <h1>{isNew ? 'Tạo phiếu nhập kho' : `Phiếu ${receipt.code}`} {!isNew && <ReceiptStatus status={receipt.status} />}</h1>
        <p className="muted">Nhập vào: {store?.name || 'cửa hàng đang chọn'}</p>
        {!isNew && receipt.status === 'confirmed' && (
          <p className="muted">Đã nhập kho bởi {receipt.confirmedByName || '—'} lúc {fmtDate(receipt.confirmedAt)}. Phiếu đã nhập kho không sửa được.</p>
        )}
        {!isNew && isDraft && (
          <p className="muted">Người tạo: {receipt.createdByName || '—'}, lúc {fmtDate(receipt.createdAt)}</p>
        )}
        {!isNew && isDraft && !editable && (
          <div className="notice">Bạn chỉ xem được phiếu này: chỉ người tạo phiếu hoặc người có quyền xác nhận mới sửa được.</div>
        )}
        <FormError message={form.formError} />
        <div className="row">
          <Field label="Nhà cung cấp" name="supplier" value={supplier} disabled={!editable}
            onChange={(e) => setSupplier(e.target.value)} error={form.errors.supplier} />
        </div>
        <TextArea label="Ghi chú" name="note" value={note} disabled={!editable}
          onChange={(e) => setNote(e.target.value)} error={form.errors.note} />
      </div>

      <div className="card">
        <h2>Mặt hàng nhập</h2>
        {editable && <ItemPicker takenKeys={takenKeys} onPick={addLine} />}
        {form.errors.items && <div className="form-err">{form.errors.items}</div>}
        {lines.length === 0 ? <p className="muted">Chưa có mặt hàng nào.</p> : (
          <table>
            <thead><tr><th>Mặt hàng</th><th>Số lượng</th><th>Giá nhập (đồng)</th><th>Thành tiền</th><th /></tr></thead>
            <tbody>
              {lines.map((l, i) => {
                const err = form.errors[`items.${i}.quantity`] || form.errors[`items.${i}.unitCost`]
                  || form.errors[`items.${i}.variantId`] || form.errors[`items.${i}.accessoryId`];
                return (
                  <tr key={l.key}>
                    <td>{l.name} {l.sku && <span className="muted">({l.sku})</span>}
                      {err && <div className="err">{err}</div>}</td>
                    <td>
                      <input className="line-input" type="number" min="1" aria-label={`Số lượng ${l.name}`} value={l.quantity}
                        disabled={!editable} onChange={(e) => setLine(l.key, 'quantity', e.target.value)} />
                      {l.unit && <span className="muted"> {l.unit}</span>}
                    </td>
                    <td>
                      <input className="line-input" type="number" min="0" aria-label={`Giá nhập ${l.name}`} value={l.unitCost}
                        disabled={!editable} onChange={(e) => setLine(l.key, 'unitCost', e.target.value)} />
                    </td>
                    <td>{fmtMoney((Number(l.quantity) || 0) * (Number(l.unitCost) || 0))}</td>
                    <td>{editable && <button type="button" className="link" onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}>Bỏ</button>}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
        <div className="totals"><span>Tổng số lượng: {totalQty}</span><span>Tổng tiền: {fmtMoney(totalAmount)}</span></div>
      </div>

      {isDraft && (
        <div className="card">
          <div className="savebar">
            {editable && <button onClick={save} disabled={form.busy || !dirty}>Lưu nháp</button>}
            {!isNew && canConfirmPerm && <button onClick={confirm} disabled={dirty || form.busy}>Xác nhận nhập kho</button>}
            {!isNew && editable && <button className="danger" onClick={remove}>Xóa phiếu</button>}
          </div>
          {!isNew && canConfirmPerm && dirty && <p className="muted">Hãy lưu nháp trước khi xác nhận nhập kho.</p>}
          {!isNew && !canConfirmPerm && <p className="muted">Chỉ quản lý hoặc chủ cửa hàng (quyền inventory:confirm) mới xác nhận nhập kho được.</p>}
        </div>
      )}
    </>
  );
}

// Mỗi phiếu có state riêng: đổi mã phiếu trên đường dẫn thì dựng lại, không bao giờ hiện dữ liệu của phiếu cũ
export default function ReceiptEditor() {
  const { id } = useParams();
  return <Editor key={id || 'new'} id={id} />;
}
