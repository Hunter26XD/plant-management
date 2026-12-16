import { Link } from 'react-router-dom';
import { useAuth } from '../auth.jsx';
import { Field, FormError } from '../components.jsx';
import { useFormSubmit, useValues } from '../hooks.js';

export default function Login() {
  const { login } = useAuth();
  const [values, onChange] = useValues({ email: '', password: '' });
  const form = useFormSubmit();

  const submit = (e) => {
    e.preventDefault();
    form.run(() => login(values)); // đăng nhập xong, PublicOnly tự chuyển trang
  };

  return (
    <form className="card narrow" onSubmit={submit} noValidate>
      <h1>Đăng nhập</h1>
      <FormError message={form.formError} />
      <Field label="Email" name="email" type="email" autoComplete="username"
        value={values.email} onChange={onChange} error={form.errors.email} />
      <Field label="Mật khẩu" name="password" type="password" autoComplete="current-password"
        value={values.password} onChange={onChange} error={form.errors.password} />
      <button type="submit" disabled={form.busy}>Đăng nhập</button>
      <p className="muted">Chưa có tài khoản? <Link to="/register">Đăng ký</Link></p>
    </form>
  );
}
