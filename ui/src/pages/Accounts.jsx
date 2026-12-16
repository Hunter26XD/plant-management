import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Denied, Field, FormError, StatusBadge } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';
import { useToast } from '../toast.jsx';

const STATUSES = ['active', 'locked', 'disabled'];

function CreateForm({ onCreated }) {
  const toast = useToast();
  const empty = { fullName: '', email: '', password: '' };
  const [values, onChange, setValues] = useValues(empty);
  const form = useFormSubmit();

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      await api('/accounts', { method: 'POST', body: values });
      setValues(empty);
      toast('Đã tạo tài khoản');
      onCreated();
    });
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>Tạo tài khoản</h2>
      <FormError message={form.formError} />
      <div className="row">
        <Field label="Họ tên" name="fullName" value={values.fullName} onChange={onChange} error={form.errors.fullName} />
        <Field label="Email" name="email" type="email" value={values.email} onChange={onChange} error={form.errors.email} />
        <Field label="Mật khẩu" name="password" type="password" value={values.password} onChange={onChange} error={form.errors.password} />
      </div>
      <button type="submit" disabled={form.busy}>Tạo</button>
    </form>
  );
}

export default function Accounts() {
  const { can } = useAuth();
  const [params, setParams] = useSearchParams();
  const page = Number(params.get('page') || 1);
  const q = params.get('q') || '';
  const status = params.get('status') || '';
  const [showCreate, setShowCreate] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ loading: true, data: [], meta: null, error: '' });
  const allowed = can('account:read');

  useEffect(() => {
    if (!allowed) return undefined;
    let stale = false;
    setState((s) => ({ ...s, loading: true, error: '' }));
    const query = new URLSearchParams({ page, pageSize: 10 });
    if (q) query.set('q', q);
    if (status) query.set('status', status);
    api('/accounts?' + query)
      .then((r) => { if (!stale) setState({ loading: false, data: r.data, meta: r.meta, error: '' }); })
      .catch((e) => { if (!stale) setState({ loading: false, data: [], meta: null, error: e.message }); });
    return () => { stale = true; };
  }, [allowed, page, q, status, reloadKey]);

  if (!allowed) return <Denied />;

  const filter = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    const next = {};
    if (f.get('q').trim()) next.q = f.get('q').trim();
    if (f.get('status')) next.status = f.get('status');
    setParams(next);
  };
  const goPage = (p) => setParams({ ...(q && { q }), ...(status && { status }), page: p });

  const { loading, data, meta, error } = state;
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <>
      <div className="bar">
        <h1>Tài khoản</h1>
        {can('account:create') && (
          <button className="ghost" onClick={() => setShowCreate((v) => !v)}>Tạo tài khoản</button>
        )}
      </div>
      {showCreate && <CreateForm onCreated={() => { setShowCreate(false); setReloadKey((k) => k + 1); }} />}

      <form className="card row" onSubmit={filter} key={`${q}|${status}`}>
        <label>Tìm kiếm<input name="q" placeholder="Email hoặc họ tên" defaultValue={q} /></label>
        <label>Trạng thái
          <select name="status" defaultValue={status}>
            <option value="">Tất cả</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
        <button type="submit">Lọc</button>
      </form>

      <div className="card">
        {loading && 'Đang tải...'}
        {error && <div className="form-err">{error}</div>}
        {!loading && !error && (data.length ? (
          <>
            <table>
              <thead><tr><th>ID</th><th>Họ tên</th><th>Email</th><th>Trạng thái</th><th /></tr></thead>
              <tbody>
                {data.map((a) => (
                  <tr key={a.id}>
                    <td>{a.id}</td><td>{a.fullName}</td><td>{a.email}</td>
                    <td><StatusBadge status={a.status} /></td>
                    <td><Link to={`/accounts/${a.id}`}>Xem</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pager">
              <span className="muted">{meta.total} tài khoản, trang {meta.page}/{pages}</span>
              <button className="ghost" disabled={meta.page <= 1} onClick={() => goPage(meta.page - 1)}>Trước</button>
              <button className="ghost" disabled={meta.page >= pages} onClick={() => goPage(meta.page + 1)}>Sau</button>
            </div>
          </>
        ) : <p className="muted">Không có tài khoản nào.</p>)}
      </div>
    </>
  );
}
