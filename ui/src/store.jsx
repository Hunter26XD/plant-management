import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api } from './api.js';
import { useAuth } from './auth.jsx';

const StoreContext = createContext(null);
export const useStore = () => useContext(StoreContext);

// Quản lý "cửa hàng đang làm việc": dữ liệu danh mục, cây, phụ kiện đều thuộc về cửa hàng này
export function StoreProvider({ children }) {
  const { me, reload } = useAuth();
  const accountId = me?.account.id;
  const [stores, setStores] = useState([]);
  const [storeId, setStoreIdState] = useState(() => Number(localStorage.getItem('storeId')) || null);
  const [loaded, setLoaded] = useState(false);

  const setStoreId = useCallback((id) => {
    if (id) localStorage.setItem('storeId', id); else localStorage.removeItem('storeId');
    setStoreIdState(id || null);
  }, []);

  const refreshStores = useCallback(async () => {
    const { data } = await api('/stores?pageSize=100');
    setStores(data);
    return data;
  }, []);

  // Sau khi đăng nhập: tải danh sách cửa hàng được phép, giữ lại lựa chọn cũ nếu còn hợp lệ
  useEffect(() => {
    if (!accountId) { setStores([]); setLoaded(false); return undefined; }
    let stale = false;
    refreshStores()
      .then((list) => {
        if (stale) return;
        const next = list.find((s) => s.id === storeId) ? storeId : (list[0]?.id ?? null);
        if (next !== storeId) setStoreId(next);
        setLoaded(true);
      })
      .catch(() => setLoaded(true));
    return () => { stale = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accountId]);

  // Đổi cửa hàng thì tải lại quyền trong cửa hàng đó
  useEffect(() => { if (accountId) reload().catch(() => {}); }, [storeId, accountId, reload]);

  const store = stores.find((s) => s.id === storeId) || null;
  return (
    <StoreContext.Provider value={{ stores, storeId, store, setStoreId, refreshStores, loaded }}>
      {children}
    </StoreContext.Provider>
  );
}
