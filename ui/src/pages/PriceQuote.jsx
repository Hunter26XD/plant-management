import { useState } from 'react';
import { Field, FormError, Select } from '../components.jsx';
import { getQuote } from '../services/pricingApi.js';
import QuoteSteps from '../components/pricing/QuoteSteps.jsx';

export default function PriceQuote() {
  const [form, setForm] = useState({ unitPrice: '25000', qty: '30', customerType: 'WHOLESALE', category: 'Sen đá' });
  const [quote, setQuote] = useState(null);
  const [error, setError] = useState('');
  const set = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setQuote(null); };

  async function submit(e) {
    e.preventDefault();
    setError('');
    try {
      const { data } = await getQuote({ ...form, unitPrice: Number(form.unitPrice), qty: Number(form.qty) });
      setQuote(data);
    } catch (err) {
      setQuote(null);
      setError(err.message);
    }
  }

  return (
    <>
      <form className="card" onSubmit={submit}>
        <h1>Báo giá</h1>
        <FormError message={error} />
        <div className="row">
          <Field label="Đơn giá" name="unitPrice" type="number" min="0" required value={form.unitPrice} onChange={set} />
          <Field label="Số lượng" name="qty" type="number" min="1" required value={form.qty} onChange={set} />
          <Select label="Loại khách" name="customerType" value={form.customerType} onChange={set}
            options={[{ value: 'RETAIL', label: 'Khách lẻ' }, { value: 'WHOLESALE', label: 'Khách sỉ' }]} />
          <Field label="Danh mục" name="category" value={form.category} onChange={set} />
          <button>Tính giá</button>
        </div>
      </form>
      {quote && <QuoteSteps quote={quote} />}
    </>
  );
}
