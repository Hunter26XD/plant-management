import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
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

  const loadMe = useCallback(async () => {
    const { data } = await api('/auth/me');
    setMe(data);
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
