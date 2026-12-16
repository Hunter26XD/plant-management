import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Denied, Field, FormError, resourceLabel } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';
import { useToast } from '../toast.jsx';

function InfoCard({ role, onSaved }) {
  const { can } = useAuth();
  const toast = useToast();
  const [values, onChange] = useValues({ name: role.name, description: role.description || '' });
  const form = useFormSubmit();
  const editable = can('role:update') && !role.locked;

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      const body = { description: values.description };
      if (!role.isSystem) body.name = values.name; // vai trò hệ thống không đổi tên
      await api('/roles/' + role.id, { method: 'PATCH', body });
      toast('Đã lưu thông tin');
      onSaved();
    });
  };

  return (
    <form className="card" onSubmit={submit} noValidate>
      <h1>
        Vai trò: {role.name} {role.isSystem && <span className="badge">hệ thống</span>}{' '}
        <span className="badge">{role.scope}</span>
      </h1>
      {role.locked && (
        <div className="notice">
          Vai trò này luôn có mọi quyền và bị khóa để tránh việc tự mất quyền quản trị, nên không thể chỉnh sửa.
        </div>
      )}
      <FormError message={form.formError} />
      <div className="row">
        <Field label="Tên" name="name" value={values.name} onChange={onChange} error={form.errors.name}
          disabled={!editable || role.isSystem} />
        <Field label="Mô tả" name="description" value={values.description} onChange={onChange}
          error={form.errors.description} disabled={!editable} />
      </div>
      {editable && <button type="submit" disabled={form.busy}>Lưu thông tin</button>}
    </form>
  );
}

function PermissionsCard({ role, catalog, canReadCatalog, onSaved }) {
  const { can, reload } = useAuth();
  const toast = useToast();
  const form = useFormSubmit();
  const initial = useMemo(() => new Set(role.permissions.map((p) => p.id)), [role.permissions]);
  const [selected, setSelected] = useState(initial);
  useEffect(() => setSelected(new Set(initial)), [initial]);
  const editable = can('role:update') && !role.locked;

  const groups = useMemo(() => {
    const map = new Map();
    for (const p of catalog) {
      if (!map.has(p.resource)) map.set(p.resource, []);
      map.get(p.resource).push(p);
    }
    return [...map.entries()];
  }, [catalog]);

  const added = [...selected].filter((id) => !initial.has(id)).length;
  const removed = [...initial].filter((id) => !selected.has(id)).length;
  const dirty = added + removed > 0;

  const toggle = (id) => setSelected((s) => {
    const next = new Set(s);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });
  const toggleGroup = (items) => setSelected((s) => {
    const next = new Set(s);
    const all = items.every((p) => next.has(p.id));
    items.forEach((p) => (all ? next.delete(p.id) : next.add(p.id)));
    return next;
  });

  const save = () => form.run(async () => {
    await api(`/roles/${role.id}/permissions`, { method: 'PUT', body: { permissionIds: [...selected] } });
    toast('Đã lưu quyền, có hiệu lực ngay');
    await reload(); // làm mới quyền của chính người đang đăng nhập để menu cập nhật
    onSaved();
  });

  if (!canReadCatalog) {
    return (
      <div className="card">
        <h2>Quyền của vai trò</h2>
        <div className="notice">Bạn cần quyền permission:read để xem và chọn quyền.</div>
        <p>{role.permissions.map((p) => p.code).join(', ') || 'Chưa có quyền nào.'}</p>
      </div>
    );
  }

  return (
    <div className="card">
      <h2>Quyền của vai trò</h2>
      <p className="muted">Đã chọn {selected.size}/{catalog.length} quyền{dirty && ` (thêm ${added}, bỏ ${removed}, chưa lưu)`}</p>
      {groups.map(([resource, items]) => (
        <div className="perm-group" key={resource}>
          <h3>
            {resourceLabel(resource)}
            {editable && (
              <button type="button" className="link" onClick={() => toggleGroup(items)}>
                {items.every((p) => selected.has(p.id)) ? 'Bỏ chọn nhóm' : 'Chọn cả nhóm'}
              </button>
            )}
          </h3>
          {items.map((p) => (
            <label className="perm-item" key={p.id}>
              <input type="checkbox" checked={selected.has(p.id)} disabled={!editable} onChange={() => toggle(p.id)} />
              <span><code>{p.code}</code><small>{p.description}</small></span>
            </label>
          ))}
        </div>
      ))}
      <FormError message={form.formError} />
      {form.errors.permissionIds && <div className="form-err">{form.errors.permissionIds}</div>}
      {editable && (
        <div className="savebar">
          <button onClick={save} disabled={!dirty || form.busy}>Lưu quyền</button>
          <button className="ghost" disabled={!dirty} onClick={() => setSelected(new Set(initial))}>Hoàn tác</button>
        </div>
      )}
    </div>
  );
}

function DeleteCard({ role }) {
  const toast = useToast();
  const nav = useNavigate();
  const remove = async () => {
    if (!window.confirm(`Xóa vai trò ${role.name}? Thao tác này không hoàn tác được.`)) return;
    try {
      await api('/roles/' + role.id, { method: 'DELETE' });
      toast('Đã xóa vai trò');
      nav('/roles');
    } catch (err) { toast(err.message); }
  };
  return (
    <div className="card">
      <h2>Xóa vai trò</h2>
      <p className="muted">Chỉ xóa được vai trò không phải vai trò hệ thống và chưa gán cho tài khoản nào.</p>
      <button className="danger" onClick={remove}>Xóa vai trò</button>
    </div>
  );
}

export default function RoleDetail() {
  const { id } = useParams();
  const { can } = useAuth();
  const [role, setRole] = useState(null);
  const [catalog, setCatalog] = useState([]);
  const [error, setError] = useState('');
  const allowed = can('role:read');
  const canReadCatalog = can('permission:read');

  const load = useCallback(async () => {
    try {
      setRole((await api('/roles/' + id)).data);
      if (canReadCatalog) setCatalog((await api('/permissions')).data);
    } catch (e) { setError(e.message); }
  }, [id, canReadCatalog]);

  useEffect(() => {
    if (!allowed) return;
    setRole(null);
    setError('');
    load();
  }, [allowed, load]);

  if (!allowed) return <Denied />;
  if (error) return <div className="card"><div className="form-err">{error}</div><Link to="/roles">Quay lại</Link></div>;
  if (!role) return <div className="card">Đang tải...</div>;

  return (
    <>
      <p><Link to="/roles">&larr; Danh sách vai trò</Link></p>
      <InfoCard key={`${role.name}|${role.description}`} role={role} onSaved={load} />
      <PermissionsCard role={role} catalog={catalog} canReadCatalog={canReadCatalog} onSaved={load} />
      {can('role:delete') && !role.isSystem && <DeleteCard role={role} />}
    </>
  );
}
