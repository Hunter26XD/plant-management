import { useState } from 'react';

// Quản lý trạng thái gửi form: khóa nút khi đang gửi, giữ lỗi theo từng ô
export function useFormSubmit() {
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState('');

  async function run(fn) {
    setBusy(true);
    setErrors({});
    setFormError('');
    try {
      await fn();
      return true;
    } catch (err) {
      const details = err.details || {};
      setErrors(details);
      if (!Object.keys(details).length) setFormError(err.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return { busy, errors, formError, run };
}

export function useValues(initial) {
  const [values, setValues] = useState(initial);
  const onChange = (e) => setValues((v) => ({ ...v, [e.target.name]: e.target.value }));
  return [values, onChange, setValues];
}
