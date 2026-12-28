import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { Field, FormError, Select, fmtDate } from '../components.jsx';
import { createRule, getRules } from '../services/pricingApi.js';
import { RULE_TYPES } from './ruleTypes.js';

const blank = (type) => ({ type, priority: RULE_TYPES[type].priority, effectiveFrom: '' });

function status(r) {
  if (r.active) return ['', 'Đang chạy'];
  return new Date(r.effectiveFrom) > new Date() ? ['draft', 'Chờ hiệu lực'] : ['locked', 'Đã đóng'];
}

export default function PricingRules() {
  const { can } = useAuth();
  const [rules, setRules] = useState([]);
  const [form, setForm] = useState(blank('WHOLESALE_TIER'));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const def = RULE_TYPES[form.type];

  const load = () => getRules().then((r) => setRules(r.data)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  const set = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  async function submit(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      await createRule({
        type: form.type,
        priority: Number(form.priority),
        params: def.toParams(form),
        ...(form.effectiveFrom && { effectiveFrom: new Date(form.effectiveFrom).toISOString() }),
      });
      setForm(blank(form.type));
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <>
      <div className="card">
        <h1>Quy tắc giá</h1>
        <table>
          <thead><tr><th>Loại</th><th>Nội dung</th><th>Thứ tự</th><th>Hiệu lực</th><th>Trạng thái</th></tr></thead>
          <tbody>
            {rules.map((r) => (
              <tr key={r.id}>
                <td>{RULE_TYPES[r.type]?.label || r.type}</td>
                <td>{RULE_TYPES[r.type]?.describe(r.params) || JSON.stringify(r.params)}</td>
                <td>{r.priority}</td>
                <td>{fmtDate(r.effectiveFrom)}{r.effectiveTo && ` đến ${fmtDate(r.effectiveTo)}`}</td>
                <td><span className={`badge ${status(r)[0]}`}>{status(r)[1]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {can('pricing:manage') && (
        <form className="card" onSubmit={submit}>
          <h2>Tạo phiên bản quy tắc mới</h2>
          <FormError message={error} />
          <Select label="Loại" name="type" value={form.type} onChange={(e) => setForm(blank(e.target.value))}
            options={Object.entries(RULE_TYPES).map(([value, t]) => ({ value, label: t.label }))} />
          {def.fields.map(([name, label, placeholder]) => (
            <Field key={name} label={label} name={name} placeholder={placeholder} required value={form[name] || ''} onChange={set} />
          ))}
          <Field label="Thứ tự áp dụng (số nhỏ chạy trước)" name="priority" type="number" min="0" required value={form.priority} onChange={set} />
          <Field label="Hiệu lực từ (để trống là ngay bây giờ)" name="effectiveFrom" type="datetime-local" value={form.effectiveFrom} onChange={set} />
          <button disabled={saving}>Tạo quy tắc</button>
        </form>
      )}
      {!can('pricing:manage') && <FormError message={error} />}
    </>
  );
}
