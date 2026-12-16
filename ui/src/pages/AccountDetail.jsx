import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Denied, Field, FormError, StatusBadge, fmtDate } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';
import { useToast } from '../toast.jsx';

const STATUSES = ['active', 'locked', 'disabled'];

function EditCard({ acc, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const [values, onChange] = useValues({ fullName: acc.fullName, email: acc.email });
  const form = useFormSubmit();
  const editable = can('account:update');

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      await api('/accounts/' + acc.id, { method: 'PATCH', body: values });
      toast('Đã lưu');
      onSaved();
    });
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h1>Tài khoản #{acc.id} <StatusBadge status={acc.status} /></h1>
      <FormError message={form.formError} />
      <div className="row">
        <Field label="Họ tên" name="fullName" value={values.fullName} onChange={onChange}
          error={form.errors.fullName} disabled={!editable} />
        <Field label="Email" name="email" type="email" value={values.email} onChange={onChange}
          error={form.errors.email} disabled={!editable} />
      </div>
      <p className="muted">Tạo lúc {fmtDate(acc.createdAt)}, cập nhật {fmtDate(acc.updatedAt)}</p>
      {editable && <button type="submit" disabled={form.busy}>Lưu thay đổi</button>}
    </form>
  );
}

function StatusCard({ acc, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const nav = useNavigate();
  const [status, setStatus] = useState(acc.status);
  const form = useFormSubmit();

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      await api(`/accounts/${acc.id}/status`, { method: 'PATCH', body: { status } });
      toast('Đã cập nhật trạng thái');
      onSaved();
    });
  };
  const remove = async () => {
    if (!window.confirm(`Xóa tài khoản ${acc.email}? Thao tác này không hoàn tác được.`)) return;
    try {
      await api('/accounts/' + acc.id, { method: 'DELETE' });
      toast('Đã xóa');
      nav('/accounts');
    } catch (err) { toast(err.message); }
  };

  return (
    <div className="card">
      <h2>Trạng thái</h2>
      <form className="row" onSubmit={submit} noValidate>
        <label>Trạng thái
          <select name="status" value={status} onChange={(e) => setStatus(e.target.value)}>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
          {form.errors.status && <span className="err">{form.errors.status}</span>}
        </label>
        {can('account:update') && <button type="submit" disabled={form.busy}>Cập nhật</button>}
        {can('account:delete') && <button type="button" className="danger" onClick={remove}>Xóa tài khoản</button>}
      </form>
      <FormError message={form.formError} />
    </div>
  );
}

function RolesCard({ acc, catalog, isSelf, onChanged }) {
  const { can } = useAuth();
  const toast = useToast();
  const [picked, setPicked] = useState('');
  const [storeId, setStoreId] = useState('');
  const form = useFormSubmit();
  const roleId = picked || catalog[0]?.id || ''; // danh sách role tải sau nên mặc định lấy phần tử đầu
  const selected = catalog.find((r) => String(r.id) === String(roleId));

  const assign = (e) => {
    e.preventDefault();
    form.run(async () => {
      const { data } = await api(`/accounts/${acc.id}/roles`, { method: 'POST', body: { roleId, storeId } });
      onChanged(data);
      toast('Đã gán role');
    });
  };
  const unassign = async (r) => {
    const qs = r.storeId ? `?storeId=${r.storeId}` : '';
    try {
      const { data } = await api(`/accounts/${acc.id}/roles/${r.roleId}${qs}`, { method: 'DELETE' });
      onChanged(data);
      toast('Đã gỡ role');
    } catch (err) { toast(err.message); }
  };

  return (
    <div className="card">
      <h2>Role</h2>
      {acc.roles.length ? (
        <table><tbody>
          {acc.roles.map((r) => (
            <tr key={`${r.roleId}-${r.storeId}`}>
              <td>
                <span className="badge">{r.name}</span>{' '}
                {r.storeId && <span className="muted">cửa hàng {r.storeId}</span>}
              </td>
              <td>{can('role:assign') && !isSelf && <button className="link" onClick={() => unassign(r)}>Gỡ</button>}</td>
            </tr>
          ))}
        </tbody></table>
      ) : <p className="muted">Chưa có role nào.</p>}

      {can('role:assign') && (
        <form className="row" onSubmit={assign} noValidate>
          <FormError message={form.formError} />
          <label>Role
            <select name="roleId" value={roleId} onChange={(e) => setPicked(e.target.value)}>
              {catalog.map((r) => <option key={r.id} value={r.id}>{r.name} ({r.scope})</option>)}
            </select>
            {form.errors.roleId && <span className="err">{form.errors.roleId}</span>}
          </label>
          {selected?.scope === 'store' && (
            <Field label="Mã cửa hàng" name="storeId" type="number" min="1" value={storeId}
              onChange={(e) => setStoreId(e.target.value)} error={form.errors.storeId} />
          )}
          <button type="submit" disabled={form.busy}>Gán role</button>
        </form>
      )}
    </div>
  );
}

export default function AccountDetail() {
  const { id } = useParams();
  const { can, me } = useAuth();
  const [acc, setAcc] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [error, setError] = useState('');
  const allowed = can('account:read');
  const canReadRoles = can('role:read');

  const load = useCallback(async () => {
    try {
      setAcc((await api('/accounts/' + id)).data);
      if (canReadRoles) setCatalog((await api('/roles')).data);
    } catch (e) { setError(e.message); }
  }, [id, canReadRoles]);

  useEffect(() => {
    if (!allowed) return;
    setAcc(null);
    setError('');
    load();
  }, [allowed, load]);

  if (!allowed) return <Denied />;
  if (error) return <div className="card"><div className="form-err">{error}</div><Link to="/accounts">Quay lại</Link></div>;
  if (!acc) return <div className="card">Đang tải...</div>;

  return (
    <>
      <p><Link to="/accounts">&larr; Danh sách</Link></p>
      <EditCard key={acc.updatedAt} acc={acc} onSaved={load} />
      {(can('account:update') || can('account:delete')) && <StatusCard key={`s-${acc.status}`} acc={acc} onSaved={load} />}
      <RolesCard acc={acc} catalog={catalog} isSelf={acc.id === me.account.id}
        onChanged={(roles) => setAcc({ ...acc, roles })} />
    </>
  );
}
