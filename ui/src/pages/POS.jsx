import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ProductPicker from '../components/pos/ProductPicker.jsx';
import CartPanel from '../components/pos/CartPanel.jsx';
import OrderList from '../components/pos/OrderList.jsx';
import { getSalesItems, checkoutSale } from '../services/salesApi.js';
import { fmtMoney } from '../components.jsx';
import { useToast } from '../toast.jsx';
import { useStore } from '../store.jsx';

const keyOf = (item) => `${item.itemType}:${item.itemId}`;

const newKey = () => globalThis.crypto?.randomUUID?.() || `pos-${Date.now()}-${Math.random()}`;

export default function POS() {
  const toast = useToast();
  const { storeId } = useStore();
  const [query, setQuery] = useState('');
  const [catalog, setCatalog] = useState([]);
  const [cart, setCart] = useState([]);
  const [paymentMethod, setPaymentMethod] = useState('cash');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastOrder, setLastOrder] = useState(null);
  // Giữ nguyên khóa qua lần thử lại nếu request mất kết nối sau khi server đã xử lý.
  const idempotencyKey = useRef(newKey());
  const [version, setVersion] = useState(0); // tăng để tải lại danh sách đơn

  // Giỏ hoặc phương thức thanh toán đổi thì đó là yêu cầu mới.
  const cartSignature = cart.map((item) => `${keyOf(item)}:${item.quantity}`).join('|');
  useEffect(() => { idempotencyKey.current = newKey(); }, [cartSignature, paymentMethod]);
  const request = useRef(0); // chỉ nhận kết quả của lần tải mới nhất
  // Đổi cửa hàng thì bỏ giỏ của cửa hàng cũ.
  useEffect(() => { setCart([]); setCatalog([]); setLoading(true); setLastOrder(null); setError(''); }, [storeId]);

  const loadCatalog = useCallback(async () => {
    const id = ++request.current;
    setLoading(true);
    setError('');
    try {
      const { data } = await getSalesItems(query.trim());
      if (id !== request.current) return;
      setCatalog(data);
      // Cập nhật giá và tồn mới nhất cho các dòng đang ở trong giỏ.
      setCart((current) => current.map((item) => {
        const fresh = data.find((product) => keyOf(product) === keyOf(item));
        return fresh ? { ...item, price: fresh.price, stock: fresh.stock } : item;
      }));
    } catch (e) {
      if (id === request.current) setError(e.message);
    } finally {
      if (id === request.current) setLoading(false);
    }
  }, [query, storeId]);

  useEffect(() => {
    const timer = setTimeout(loadCatalog, 250);
    return () => { clearTimeout(timer); request.current += 1; };
  }, [loadCatalog]);

  const addItem = (product) => {
    if (busy) return; // không đổi giỏ khi đang thanh toán
    setLastOrder(null);
    setCart((current) => {
      const found = current.find((item) => keyOf(item) === keyOf(product));
      if (found) return current.map((item) => item === found
        ? { ...item, quantity: Math.min(Number(item.stock), item.quantity + 1) } : item);
      return [...current, { ...product, quantity: 1 }];
    });
  };

  const changeQuantity = (product, raw) => {
    const quantity = raw === '' ? '' : Number(raw); // cho phép xóa ô để gõ số mới
    if (quantity !== '' && (!Number.isInteger(quantity) || quantity < 1)) return;
    setCart((current) => current.map((item) => keyOf(item) === keyOf(product)
      ? { ...item, quantity: quantity === '' ? '' : Math.min(Number(item.stock), quantity) } : item));
  };

  const removeItem = (product) => setCart((current) => current.filter((item) => keyOf(item) !== keyOf(product)));
  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [cart]);

  const handleCheckout = async () => {
    setBusy(true);
    setError('');
    try {
      const { data } = await checkoutSale({
        idempotencyKey: idempotencyKey.current,
        paymentMethod,
        items: cart.map(({ itemType, itemId, quantity }) => ({ itemType, itemId, quantity })),
      });
      setLastOrder(data);
      setCart([]);
      setVersion((v) => v + 1);
      toast(`Thanh toán thành công: ${data.code}`);
      await loadCatalog();
    } catch (e) {
      setError(e.message);
      if (e.code === 'INSUFFICIENT_STOCK') await loadCatalog();
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="pos-page">
      <div className="bar">
        <div><h1>Bán lẻ tại quầy</h1><p className="muted">Chọn sản phẩm, thêm vào giỏ và xác nhận thanh toán.</p></div>
        <span className="badge">Cửa hàng #{storeId || '—'}</span>
      </div>
      {error && <div className="form-err">{error}</div>}
      {lastOrder && <div className="notice">
        Đơn hàng <strong>{lastOrder.code}</strong> đã thanh toán thành công — tổng tiền {fmtMoney(lastOrder.totalAmount)}.
      </div>}
      <div className="pos-layout">
        <section>
          <label>Tìm kiếm sản phẩm
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Nhập tên cây, SKU hoặc phụ kiện..." />
          </label>
          <ProductPicker items={catalog} onAdd={addItem} loading={loading} />
        </section>
        <CartPanel items={cart} onQuantity={changeQuantity} onRemove={removeItem}
          paymentMethod={paymentMethod} setPaymentMethod={setPaymentMethod}
          total={total} onCheckout={handleCheckout} busy={busy} />
      </div>
      <OrderList key={storeId} version={version} onCancelled={() => { idempotencyKey.current = newKey(); setLastOrder(null); loadCatalog(); }} />
    </div>
  );
}
