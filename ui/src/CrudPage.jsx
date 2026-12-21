// Trang CRUD dùng chung: danh sách (tìm kiếm, lọc, phân trang) + form thêm/sửa + xóa.
// Mỗi tài nguyên chỉ cần truyền cấu hình cfg (đường dẫn API, cột, ô nhập, bộ lọc).
// Tùy chọn: readOnly (không sửa, xóa tại chỗ), createTo + createPerm (nút tạo mở trang riêng), rowActions(row).
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from './api.js';
import { useAuth } from './auth.jsx';
import { useStore } from './store.jsx';
import { useToast } from './toast.jsx';
import { useFormSubmit } from './hooks.js';
import { Denied, Field, FormError, Select, TextArea } from './components.jsx';

const initialValue = (f, row) => {
  if (row) {
    const v = row[f.name];
    return f.type === 'checkbox' ? !!v : v === null || v === undefined ? '' : String(v);
  }
  return f.type === 'checkbox' ? f.default ?? true : f.default ?? '';
};

// Đổi giá trị trong form thành dữ liệu gửi lên API
function toBody(fields, values, isNew) {
  const body = {};
  for (const f of fields) {
    if ((f.createOnly && !isNew) || (f.editOnly && isNew)) continue;
    const v = values[f.name];
    if (f.type === 'checkbox') body[f.name] = !!v;
    else if (f.type === 'number') { if (v !== '') body[f.name] = Number(v); }
    else if (f.type === 'select') {
      if (v === '') { if (f.nullable) body[f.name] = null; } else body[f.name] = f.numeric ? Number(v) : v;
    } else body[f.name] = f.nullable && String(v).trim() === '' ? null : String(v).trim();
  }
  return body;
}

function CrudForm({ cfg, row, options, onDone, onCancel }) {
  const isNew = !row;
  const toast = useToast();
  const form = useFormSubmit();
  const fields = cfg.fields.filter((f) => !(f.createOnly && !isNew) && !(f.editOnly && isNew));
  const [values, setValues] = useState(() => Object.fromEntries(fields.map((f) => [f.name, initialValue(f, row)])));
  const set = (name, v) => setValues((s) => ({ ...s, [name]: v }));

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      await api(isNew ? cfg.path : `${cfg.path}/${row.id}`, { method: isNew ? 'POST' : 'PATCH', body: toBody(fields, values, isNew) });
      toast(isNew ? `Đã thêm ${cfg.singular}` : `Đã lưu ${cfg.singular}`);
      onDone();
    });
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h2>{isNew ? `Thêm ${cfg.singular}` : `Sửa ${cfg.singular}`}</h2>
      <FormError message={form.formError} />
      <div className="row">
        {fields.filter((f) => f.type !== 'textarea' && f.type !== 'checkbox').map((f) => f.type === 'select' ? (
          <Select key={f.name} label={f.label} name={f.name} value={values[f.name]} error={form.errors[f.name]}
            onChange={(e) => set(f.name, e.target.value)}
            options={[{ value: '', label: f.emptyLabel || '— Không chọn —' }, ...(f.options || options[f.loader] || [])]} />
        ) : (
          <Field key={f.name} label={f.label} name={f.name} type={f.type === 'number' ? 'number' : 'text'}
            min={f.type === 'number' ? 0 : undefined} value={values[f.name]} error={form.errors[f.name]}
            onChange={(e) => set(f.name, e.target.value)} />
        ))}
      </div>
      {fields.filter((f) => f.type === 'textarea').map((f) => (
        <TextArea key={f.name} label={f.label} name={f.name} value={values[f.name]} error={form.errors[f.name]}
          onChange={(e) => set(f.name, e.target.value)} />
      ))}
      {fields.filter((f) => f.type === 'checkbox').map((f) => (
        <label className="check" key={f.name}>
          <input type="checkbox" checked={!!values[f.name]} onChange={(e) => set(f.name, e.target.checked)} /> {f.label}
        </label>
      ))}
      <div className="savebar" style={{ marginTop: 12 }}>
        <button type="submit" disabled={form.busy}>{isNew ? 'Thêm' : 'Lưu'}</button>
        <button type="button" className="ghost" onClick={onCancel}>Hủy</button>
      </div>
    </form>
  );
}

export default function CrudPage({ cfg, embedded = false, onChanged }) {
  const { canStore } = useAuth();
  const { storeId, stores, loaded } = useStore();
  const toast = useToast();
  const [page, setPage] = useState(1);
  const [filters, setFilters] = useState({ q: '', ...Object.fromEntries((cfg.filters || []).map((f) => [f.name, ''])) });
  const [reloadKey, setReloadKey] = useState(0);
  const [state, setState] = useState({ loading: true, data: [], meta: null, error: '' });
  const [editing, setEditing] = useState(null); // null | 'new' | dòng đang sửa
  const [options, setOptions] = useState({});

  const canRead = canStore(`${cfg.perm}:read`);
  const canCreate = canStore(cfg.createPerm || `${cfg.perm}:create`);
  const ready = !cfg.scoped || !!storeId;
  const Title = embedded ? 'h2' : 'h1';

  useEffect(() => {
    if (!canRead || !ready) return undefined;
    let stale = false;
    const query = new URLSearchParams({ page, pageSize: 10 });
    Object.entries(filters).forEach(([k, v]) => { if (v) query.set(k, v); });
    setState((s) => ({ ...s, loading: true, error: '' }));
    api(`${cfg.path}?${query}`)
      .then((r) => { if (!stale) setState({ loading: false, data: r.data, meta: r.meta, error: '' }); })
      .catch((e) => { if (!stale) setState({ loading: false, data: [], meta: null, error: e.message }); });
    return () => { stale = true; };
  }, [canRead, ready, cfg.path, storeId, page, filters, reloadKey]);

  // Tải danh sách lựa chọn (ví dụ danh mục) khi mở form
  useEffect(() => {
    if (!editing || !cfg.loaders) return;
    Object.entries(cfg.loaders).forEach(([key, load]) => load().then((list) => setOptions((o) => ({ ...o, [key]: list }))).catch(() => {}));
  }, [editing, cfg, storeId]);

  if (!canRead) return embedded ? null : <Denied />;
  if (!ready) {
    return (
      <div className="card">
        {loaded && stores.length === 0
          ? 'Bạn chưa có cửa hàng nào để làm việc.'
          : 'Hãy chọn cửa hàng đang làm việc ở thanh phía trên.'}
      </div>
    );
  }

  const changed = () => { setReloadKey((k) => k + 1); onChanged?.(); };
  const remove = async (row) => {
    if (!window.confirm(`Xóa ${cfg.singular} "${row.name}"? Thao tác này không hoàn tác được.`)) return;
    try {
      await api(`${cfg.path}/${row.id}`, { method: 'DELETE' });
      toast(`Đã xóa ${cfg.singular}`);
      changed();
    } catch (err) { toast(err.message); }
  };
  const applyFilters = (e) => {
    e.preventDefault();
    const f = new FormData(e.target);
    setFilters(Object.fromEntries([...f.entries()].map(([k, v]) => [k, String(v).trim()])));
    setPage(1);
  };

  const { loading, data, meta, error } = state;
  const pages = meta ? Math.max(1, Math.ceil(meta.total / meta.pageSize)) : 1;

  return (
    <>
      <div className="bar">
        <Title>{cfg.title}</Title>
        {canCreate && (cfg.createTo
          ? <Link className="btn ghost" to={cfg.createTo}>{cfg.createLabel || `Thêm ${cfg.singular}`}</Link>
          : !cfg.readOnly && <button className="ghost" onClick={() => setEditing('new')}>Thêm {cfg.singular}</button>)}
      </div>
      {editing && (
        <CrudForm key={editing === 'new' ? 'new' : editing.id} cfg={cfg} row={editing === 'new' ? null : editing}
          options={options} onCancel={() => setEditing(null)} onDone={() => { setEditing(null); changed(); }} />
      )}
      <form className="card row" onSubmit={applyFilters} key={JSON.stringify(filters)}>
        <label>Tìm kiếm<input name="q" placeholder="Nhập từ khóa" defaultValue={filters.q} /></label>
        {(cfg.filters || []).map((f) => (
          <label key={f.name}>{f.label}
            <select name={f.name} defaultValue={filters[f.name]}>
              {f.options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
            </select>
          </label>
        ))}
        <button type="submit">Lọc</button>
      </form>
      <div className="card">
        {loading && 'Đang tải...'}
        {error && <div className="form-err">{error}</div>}
        {!loading && !error && (data.length ? (
          <>
            <table>
              <thead><tr>{cfg.columns.map((c) => <th key={c.key}>{c.label}</th>)}<th /></tr></thead>
              <tbody>
                {data.map((row) => (
                  <tr key={row.id}>
                    {cfg.columns.map((c) => <td key={c.key}>{c.render ? c.render(row) : row[c.key]}</td>)}
                    <td className="actions">
                      {cfg.rowActions?.(row)}
                      {!cfg.readOnly && canStore(`${cfg.perm}:update`) && <button className="link" onClick={() => setEditing(row)}>Sửa</button>}
                      {!cfg.readOnly && canStore(`${cfg.perm}:delete`) && <button className="link" onClick={() => remove(row)}>Xóa</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div className="pager">
              <span className="muted">{meta.total} {cfg.singular}, trang {meta.page}/{pages}</span>
              <button className="ghost" disabled={meta.page <= 1} onClick={() => setPage(meta.page - 1)}>Trước</button>
              <button className="ghost" disabled={meta.page >= pages} onClick={() => setPage(meta.page + 1)}>Sau</button>
            </div>
          </>
        ) : <p className="muted">Chưa có {cfg.singular} nào.</p>)}
      </div>
    </>
  );
}
