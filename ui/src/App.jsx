import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Profile from './pages/Profile.jsx';
import Accounts from './pages/Accounts.jsx';
import AccountDetail from './pages/AccountDetail.jsx';
import Roles from './pages/Roles.jsx';
import RoleDetail from './pages/RoleDetail.jsx';

const useHome = () => {
  const { can } = useAuth();
  return can('account:read') ? '/accounts' : '/profile';
};

function Home() {
  const { me, loading } = useAuth();
  const home = useHome();
  if (loading) return null;
  return <Navigate to={me ? home : '/login'} replace />;
}

// Trang công khai: đã đăng nhập thì chuyển vào trong
function PublicOnly() {
  const { me, loading } = useAuth();
  const home = useHome();
  if (loading) return null;
  return me ? <Navigate to={home} replace /> : <Outlet />;
}

// Trang cần đăng nhập, kèm thanh điều hướng
function Protected() {
  const { me, loading, logout, can } = useAuth();
  if (loading) return <main><div className="card">Đang tải...</div></main>;
  if (!me) return <Navigate to="/login" replace />;
  const cls = ({ isActive }) => (isActive ? 'on' : undefined);
  return (
    <>
      <header>
        <strong>Quản lý cây cảnh</strong>
        <nav>
          {can('account:read') && <NavLink to="/accounts" className={cls}>Tài khoản</NavLink>}
          {can('role:read') && <NavLink to="/roles" className={cls}>Vai trò</NavLink>}
          <NavLink to="/profile" className={cls}>Hồ sơ</NavLink>
        </nav>
        <span id="who">{me.account.fullName}</span>
        <button className="link" onClick={logout}>Đăng xuất</button>
      </header>
      <main><Outlet /></main>
    </>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route element={<PublicOnly />}>
        <Route path="/login" element={<main><Login /></main>} />
        <Route path="/register" element={<main><Register /></main>} />
      </Route>
      <Route element={<Protected />}>
        <Route path="/profile" element={<Profile />} />
        <Route path="/accounts" element={<Accounts />} />
        <Route path="/accounts/:id" element={<AccountDetail />} />
        <Route path="/roles" element={<Roles />} />
        <Route path="/roles/:id" element={<RoleDetail />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
