import { fmtMoney } from '../../components.jsx';

export default function CartPanel({ items, onQuantity, onRemove, paymentMethod, setPaymentMethod, total, onCheckout, busy }) {
  return (
    <section className="card pos-cart">
      <h2>Giỏ hàng</h2>
      {!items.length ? <p className="muted">Chưa có sản phẩm.</p> : items.map((item) => (
        <div className="pos-cart-line" key={`${item.itemType}-${item.itemId}`}>
          <div className="pos-cart-name">
            <strong>{item.name}</strong>
            <small>{fmtMoney(item.price)} / sản phẩm</small>
          </div>
          <input aria-label={`Số lượng ${item.name}`} className="line-input" type="number" min="1"
            max={Number(item.stock)} value={item.quantity}
            disabled={busy} onChange={(e) => onQuantity(item, e.target.value)}
            onBlur={() => item.quantity === '' && onQuantity(item, 1)} />
          <strong>{fmtMoney(Number(item.price) * item.quantity)}</strong>
          <button className="link" disabled={busy} onClick={() => onRemove(item)}>Xóa</button>
        </div>
      ))}
      <div className="pos-total"><span>Tổng thanh toán</span><strong>{fmtMoney(total)}</strong></div>
      <label>Phương thức thanh toán
        <select value={paymentMethod} onChange={(e) => setPaymentMethod(e.target.value)}>
          <option value="cash">Tiền mặt</option>
          <option value="transfer">Chuyển khoản</option>
          <option value="card">Thẻ</option>
        </select>
      </label>
      <button className="pos-checkout" disabled={!items.length || busy || items.some((item) => !item.quantity)} onClick={onCheckout}>
        {busy ? 'Đang xử lý...' : 'Xác nhận thanh toán'}
      </button>
      <small className="muted">Tồn kho chỉ được trừ sau khi API xác nhận giao dịch thành công.</small>
    </section>
  );
}
