import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api.js';
import { Field, FormError } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';
import { useToast } from '../toast.jsx';

export default function Register() {
  const nav = useNavigate();
  const toast = useToast();
  const [values, onChange] = useValues({ fullName: '', email: '', password: '', confirm: '' });
  const form = useFormSubmit();

  const submit = (e) => {
    e.preventDefault();
    form.run(async () => {
      const { confirm, ...body } = values;
      if (body.password !== confirm) {
        throw Object.assign(new Error('Mật khẩu nhập lại không khớp'), { details: { confirm: 'Mật khẩu nhập lại không khớp' } });
      }
      await api('/auth/register', { method: 'POST', body });
      toast('Đăng ký thành công, hãy đăng nhập');
      nav('/login');
    });
  };

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <h1>Đăng ký</h1>
      <FormError message={form.formError} />
      <Field label="Họ tên" name="fullName" value={values.fullName} onChange={onChange} error={form.errors.fullName} />
      <Field label="Email" name="email" type="email" autoComplete="username"
        value={values.email} onChange={onChange} error={form.errors.email} />
      <Field label="Mật khẩu (tối thiểu 8 ký tự)" name="password" type="password" autoComplete="new-password"
        value={values.password} onChange={onChange} error={form.errors.password} />
      <Field label="Nhập lại mật khẩu" name="confirm" type="password" autoComplete="new-password"
        value={values.confirm} onChange={onChange} error={form.errors.confirm} />
      <button type="submit" disabled={form.busy}>Đăng ký</button>
      <p className="muted">Đã có tài khoản? <Link to="/login">Đăng nhập</Link></p>
    </form>
  );
}
