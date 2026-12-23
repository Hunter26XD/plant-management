import { fmtMoney } from '../../components.jsx';

export default function ProductPicker({ items, onAdd, loading }) {
  if (loading) return <div className="card">Đang tải sản phẩm...</div>;
  if (!items.length) return <div className="card muted">Không tìm thấy sản phẩm phù hợp.</div>;
  return (
    <div className="pos-products">
      {items.map((item) => (
        <article className="card pos-product" key={`${item.itemType}-${item.itemId}`}>
          <div>
            <strong>{item.name}</strong>
            {item.sku && <div className="muted">SKU: {item.sku}</div>}
            <div className="muted">{item.itemType === 'variant' ? 'Cây cảnh' : 'Phụ kiện'}</div>
          </div>
          <div className="pos-product-bottom">
            <div>
              <strong>{fmtMoney(item.price)}</strong>
              <div className="muted">Tồn: {item.stock}{item.unit ? ` ${item.unit}` : ''}</div>
            </div>
            <button disabled={Number(item.stock) <= 0} onClick={() => onAdd(item)}>Thêm</button>
          </div>
        </article>
      ))}
    </div>
  );
}
