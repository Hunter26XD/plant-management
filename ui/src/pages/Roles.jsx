import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Denied, Field, FormError } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';
import { useToast } from '../toast.jsx';

function CreateForm() {
  const nav = useNavigate();
  const toast = useToast();
  const [values, onChange] = useValues({ name: '', scope: 'store', description: '' });
  const form = useFormSubmit();

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      const { data } = await api('/roles', { method: 'POST', body: values });
      toast('Đã tạo vai trò, hãy chọn quyền cho vai trò');
      nav(`/roles/${data.id}`);
    });
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>Tạo vai trò</h2>
      <FormError message={form.formError} />
      <div className="row">
        <Field label="Tên (chữ thường, số, gạch dưới)" name="name" value={values.name} onChange={onChange} error={form.errors.name} />
        <div className="field">
          <label htmlFor="f-scope">Phạm vi</label>
          <select id="f-scope" name="scope" value={values.scope} onChange={onChange}>
            <option value="store">store (theo cửa hàng)</option>
            <option value="platform">platform (toàn hệ thống)</option>
          </select>
          {form.errors.scope && <span className="err">{form.errors.scope}</span>}
        </div>
        <Field label="Mô tả" name="description" value={values.description} onChange={onChange} error={form.errors.description} />
      </div>
      <button type="submit" disabled={form.busy}>Tạo</button>
    </form>
  );
}

export default function Roles() {
  const { can } = useAuth();
  const allowed = can('role:read');
  const [showCreate, setShowCreate] = useState(false);
  const [state, setState] = useState({ loading: true, data: [], error: '' });

  useEffect(() => {
    if (!allowed) return undefined;
    let stale = false;
    api('/roles')
      .then((r) => { if (!stale) setState({ loading: false, data: r.data, error: '' }); })
      .catch((e) => { if (!stale) setState({ loading: false, data: [], error: e.message }); });
    return () => { stale = true; };
  }, [allowed]);

  if (!allowed) return <Denied />;
  const { loading, data, error } = state;

  return (
    <>
      <div className="bar">
        <h1>Vai trò</h1>
        {can('role:create') && <button className="ghost" onClick={() => setShowCreate((v) => !v)}>Tạo vai trò</button>}
      </div>
      {showCreate && <CreateForm />}
      <div className="card">
        {loading && 'Đang tải...'}
        {error && <div className="form-err">{error}</div>}
        {!loading && !error && (
          <table>
            <thead><tr><th>Tên</th><th>Phạm vi</th><th>Mô tả</th><th>Quyền</th><th>Tài khoản</th><th /></tr></thead>
            <tbody>
              {data.map((r) => (
                <tr key={r.id}>
                  <td>
                    {r.name} {r.isSystem && <span className="badge">hệ thống</span>}
                  </td>
                  <td>{r.scope}</td>
                  <td className="muted">{r.description}</td>
                  <td>{r.permissionCount}</td>
                  <td>{r.accountCount}</td>
                  <td><Link to={`/roles/${r.id}`}>Xem</Link></td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </>
  );
}
