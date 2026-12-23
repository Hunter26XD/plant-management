import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import ProductPicker from '../components/pos/ProductPicker.jsx';
import CartPanel from '../components/pos/CartPanel.jsx';
import OrderList from '../components/pos/OrderList.jsx';
import { getSalesItems, checkoutSale, getPosSession, savePosSession, resetPosSession } from '../services/salesApi.js';
import { fmtMoney } from '../components.jsx';
import { useToast } from '../toast.jsx';
import { useStore } from '../store.jsx';

const keyOf = (item) => `${item.itemType}:${item.itemId}`;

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
  // Giỏ và idempotency key nằm ở server; trang chỉ giữ sessionId và version.
  const session = useRef(null);
  const queue = useRef(Promise.resolve()); // gửi các thay đổi giỏ lần lượt
  const [ready, setReady] = useState(false);
  const [version, setVersion] = useState(0); // tăng để tải lại danh sách đơn

  const request = useRef(0); // chỉ nhận kết quả của lần tải mới nhất
  // Đổi cửa hàng thì bỏ giỏ của cửa hàng cũ.
  const show = (data) => {
    session.current = data;
    setCart(data.items);
    setPaymentMethod(data.paymentMethod);
  };

  // Tải phiên từ server: lúc mở trang, reload, đổi cửa hàng hoặc khi giỏ bị lệch.
  const restore = useCallback(async () => {
    let { data } = await getPosSession();
    if (data.status === 'completed') {
      if (data.order.status === 'completed') setLastOrder(data.order);
      ({ data } = await resetPosSession(data.sessionId));
    }
    show(data);
    setReady(true);
  }, []);

  useEffect(() => {
    session.current = null;
    setReady(false); setCart([]); setCatalog([]); setLoading(true); setLastOrder(null); setError('');
    queue.current = queue.current.then(restore).catch((e) => setError(e.message));
  }, [storeId, restore]);

  const save = (items, method) => {
    const target = session.current?.sessionId;
    queue.current = queue.current.then(async () => {
      if (!target || session.current?.sessionId !== target) return;
      const { data } = await savePosSession({
        sessionId: target, version: session.current.version, paymentMethod: method,
        items: items.map(({ itemType, itemId, quantity }) => ({ itemType, itemId, quantity: quantity || 1 })),
      });
      session.current = data;
    }).catch(async (e) => {
      session.current = null; // bỏ các lần lưu đang chờ, lấy lại giỏ từ server
      await restore().catch(() => setReady(false));
      setError(e.message);
    });
  };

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

  const locked = busy || !ready;
  const updateCart = (items) => { setCart(items); save(items, paymentMethod); };

  const addItem = (product) => {
    if (locked) return;
    setLastOrder(null);
    const found = cart.find((item) => keyOf(item) === keyOf(product));
    updateCart(found
      ? cart.map((item) => item === found ? { ...item, quantity: Math.min(Number(item.stock), Number(item.quantity) + 1) } : item)
      : [...cart, { ...product, quantity: 1 }]);
  };

  const changeQuantity = (product, raw) => {
    const quantity = raw === '' ? '' : Number(raw); // cho phép xóa ô để gõ số mới
    if (locked || (quantity !== '' && (!Number.isInteger(quantity) || quantity < 1))) return;
    const items = cart.map((item) => keyOf(item) === keyOf(product)
      ? { ...item, quantity: quantity === '' ? '' : Math.min(Number(item.stock), quantity) } : item);
    if (quantity === '') setCart(items);
    else updateCart(items);
  };

  const removeItem = (product) => { if (!locked) updateCart(cart.filter((item) => keyOf(item) !== keyOf(product))); };
  const changePayment = (method) => { if (!locked) { setPaymentMethod(method); save(cart, method); } };
  const total = useMemo(() => cart.reduce((sum, item) => sum + Number(item.price) * item.quantity, 0), [cart]);

  const handleCheckout = async () => {
    setBusy(true);
    setError('');
    try {
      await queue.current; // chờ giỏ lưu xong
      if (!session.current) return;
      const { sessionId, version: cartVersion } = session.current;
      const { data } = await checkoutSale({ sessionId, version: cartVersion });
      await restore();
      setLastOrder(data);
      setVersion((v) => v + 1);
      toast(`Thanh toán thành công: ${data.code}`);
      await loadCatalog();
    } catch (e) {
      await restore().catch(() => {});
      setError(e.message);
      setVersion((v) => v + 1);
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
          paymentMethod={paymentMethod} setPaymentMethod={changePayment}
          total={total} onCheckout={handleCheckout} busy={locked} />
      </div>
      <OrderList key={storeId} version={version} onCancelled={() => { setLastOrder(null); loadCatalog(); }} />
    </div>
  );
}
