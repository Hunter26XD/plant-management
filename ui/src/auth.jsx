import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { api, clearToken, getToken, setToken, setUnauthorizedHandler } from './api.js';

const AuthContext = createContext(null);
export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [me, setMe] = useState(null); // { account, roles, permissions }
  const [loading, setLoading] = useState(!!getToken());

  const logout = useCallback(() => {
    clearToken();
    setMe(null);
    setLoading(false);
  }, []);

  // /auth/me có thể bị gọi liền nhau (đăng nhập, rồi đổi cửa hàng). Chỉ nhận kết quả của lần gọi MỚI NHẤT,
  // tránh việc phản hồi cũ về muộn rồi ghi đè quyền mới.
  const latestMe = useRef(0);
  const loadMe = useCallback(async () => {
    const seq = ++latestMe.current;
    const { data } = await api('/auth/me');
    if (seq === latestMe.current) setMe(data);
    return data;
  }, []);

  // Khi API trả 401 ở bất kỳ đâu thì tự đăng xuất
  useEffect(() => { setUnauthorizedHandler(logout); }, [logout]);

  useEffect(() => {
    if (!getToken()) return;
    loadMe().catch(logout).finally(() => setLoading(false));
  }, [loadMe, logout]);

  const login = useCallback(async (body) => {
    const { data } = await api('/auth/login', { method: 'POST', body });
    setToken(data.token);
    await loadMe();
  }, [loadMe]);

  const value = useMemo(
    () => ({ me, loading, login, logout, reload: loadMe,
      can: (p) => !!me && me.permissions.includes(p),                                   // quyền cấp nền tảng
      canStore: (p) => !!me && (me.permissionsInStore || me.permissions).includes(p) }), // quyền trong cửa hàng đang chọn
    [me, loading, login, logout, loadMe]
  );
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
