import { api } from '../api.js';
import { useAuth } from '../auth.jsx';
import { Field, FormError } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';
import { useToast } from '../toast.jsx';

export default function Profile() {
  const { me } = useAuth();
  const toast = useToast();
  const empty = { currentPassword: '', newPassword: '' };
  const [values, onChange, setValues] = useValues(empty);
  const form = useFormSubmit();
  const { account, roles } = me;

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      await api('/auth/change-password', { method: 'POST', body: values });
      setValues(empty);
      toast('Đã đổi mật khẩu');
    });
  };

  return (
    <>
      <div className="card">
        <h1>Hồ sơ</h1>
        <p><b>{account.fullName}</b><br /><span className="muted">{account.email}</span></p>
        <p>
          Role:{' '}
          {roles.length ? roles.map((r) => (
            <span key={`${r.roleId}-${r.storeId}`} className="badge">
              {r.name}{r.storeId ? ` (cửa hàng ${r.storeId})` : ''}
            </span>
          )) : <span className="muted">chưa có role nào</span>}
        </p>
      </div>
      <form className="card" onSubmit={submit} noValidate>
        <h2>Đổi mật khẩu</h2>
        <FormError message={form.formError} />
        <Field label="Mật khẩu hiện tại" name="currentPassword" type="password" autoComplete="current-password"
          value={values.currentPassword} onChange={onChange} error={form.errors.currentPassword} />
        <Field label="Mật khẩu mới (tối thiểu 8 ký tự)" name="newPassword" type="password" autoComplete="new-password"
          value={values.newPassword} onChange={onChange} error={form.errors.newPassword} />
        <button type="submit" disabled={form.busy}>Đổi mật khẩu</button>
      </form>
    </>
  );
}
