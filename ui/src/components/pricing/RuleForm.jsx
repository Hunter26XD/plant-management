import { useState } from 'react';
import { Field, FormError, Select } from '../../components.jsx';
import { createRule } from '../../services/pricingApi.js';
import { RULE_TYPES } from '../../pages/ruleTypes.js';

const blank = (type) => ({ type, priority: RULE_TYPES[type].priority, effectiveFrom: '' });
const typeOptions = Object.entries(RULE_TYPES).map(([value, t]) => ({ value, label: t.label }));

export default function RuleForm({ onCreated }) {
  const [form, setForm] = useState(blank('WHOLESALE_TIER'));
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const def = RULE_TYPES[form.type];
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
      await onCreated();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="card" onSubmit={submit}>
      <h2>Tạo phiên bản quy tắc mới</h2>
      <FormError message={error} />
      <Select label="Loại" name="type" value={form.type} options={typeOptions}
        onChange={(e) => setForm(blank(e.target.value))} />
      {def.fields.map(([name, label, placeholder]) => (
        <Field key={name} label={label} name={name} placeholder={placeholder} required value={form[name] || ''} onChange={set} />
      ))}
      <Field label="Thứ tự áp dụng (số nhỏ chạy trước)" name="priority" type="number" min="0" required value={form.priority} onChange={set} />
      <Field label="Hiệu lực từ (để trống là ngay bây giờ)" name="effectiveFrom" type="datetime-local" value={form.effectiveFrom} onChange={set} />
      <button disabled={saving}>Tạo quy tắc</button>
    </form>
  );
}
