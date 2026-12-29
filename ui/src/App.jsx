import { Navigate, NavLink, Outlet, Route, Routes } from 'react-router-dom';
import { useAuth } from './auth.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import Profile from './pages/Profile.jsx';
import Accounts from './pages/Accounts.jsx';
import AccountDetail from './pages/AccountDetail.jsx';
import Roles from './pages/Roles.jsx';
import RoleDetail from './pages/RoleDetail.jsx';
import Stores from './pages/Stores.jsx';
import Categories from './pages/Categories.jsx';
import Plants from './pages/Plants.jsx';
import PlantDetail from './pages/PlantDetail.jsx';
import Accessories from './pages/Accessories.jsx';
import Receipts from './pages/Receipts.jsx';
import ReceiptEditor from './pages/ReceiptEditor.jsx';
import Stock from './pages/Stock.jsx';
import POS from './pages/POS.jsx';
import PricingRules from './pages/PricingRules.jsx';
import PriceQuote from './pages/PriceQuote.jsx';
import { useStore } from './store.jsx';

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
  const { me, loading, logout, can, canStore } = useAuth();
  const { stores, storeId, setStoreId } = useStore();
  if (loading) return <main><div className="card">Đang tải...</div></main>;
  if (!me) return <Navigate to="/login" replace />;
  const cls = ({ isActive }) => (isActive ? 'on' : undefined);
  return (
    <>
      <header>
        <strong>Quản lý cây cảnh</strong>
        <nav>
          {canStore('store:read') && <NavLink to="/stores" className={cls}>Cửa hàng</NavLink>}
          {canStore('category:read') && <NavLink to="/categories" className={cls}>Danh mục</NavLink>}
          {canStore('plant:read') && <NavLink to="/plants" className={cls}>Cây cảnh</NavLink>}
          {canStore('accessory:read') && <NavLink to="/accessories" className={cls}>Phụ kiện</NavLink>}
          {canStore('inventory:read') && <NavLink to="/inventory/receipts" className={cls}>Nhập kho</NavLink>}
          {canStore('inventory:read') && <NavLink to="/inventory/stock" className={cls}>Tồn kho</NavLink>}
          {canStore('sales:read') && <NavLink to="/pos" className={cls}>Bán hàng</NavLink>}
          {canStore('sales:read') && <NavLink to="/pricing/rules" className={cls}>Quy tắc giá</NavLink>}
          {canStore('sales:read') && <NavLink to="/pricing/quote" className={cls}>Báo giá</NavLink>}
          {can('account:read') && <NavLink to="/accounts" className={cls}>Tài khoản</NavLink>}
          {can('role:read') && <NavLink to="/roles" className={cls}>Vai trò</NavLink>}
          <NavLink to="/profile" className={cls}>Hồ sơ</NavLink>
        </nav>
        {stores.length > 0 && (
          <select className="store-select" aria-label="Cửa hàng đang làm việc" value={storeId || ''}
            onChange={(e) => setStoreId(Number(e.target.value))}>
            {stores.map((s) => <option key={s.id} value={s.id}>{s.isBranch ? '— ' : ''}{s.name}</option>)}
          </select>
        )}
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
        <Route path="/stores" element={<Stores />} />
        <Route path="/categories" element={<Categories />} />
        <Route path="/plants" element={<Plants />} />
        <Route path="/plants/:id" element={<PlantDetail />} />
        <Route path="/accessories" element={<Accessories />} />
        <Route path="/inventory/receipts" element={<Receipts />} />
        <Route path="/inventory/receipts/new" element={<ReceiptEditor />} />
        <Route path="/inventory/receipts/:id" element={<ReceiptEditor />} />
        <Route path="/inventory/stock" element={<Stock />} />
        <Route path="/pos" element={<POS />} />
        <Route path="/pricing/rules" element={<PricingRules />} />
        <Route path="/pricing/quote" element={<PriceQuote />} />
        <Route path="/roles" element={<Roles />} />
        <Route path="/roles/:id" element={<RoleDetail />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
