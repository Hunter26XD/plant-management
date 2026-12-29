import { useEffect, useState } from 'react';
import { useAuth } from '../auth.jsx';
import { FormError } from '../components.jsx';
import RuleForm from '../components/pricing/RuleForm.jsx';
import RuleTable from '../components/pricing/RuleTable.jsx';
import { getRules } from '../services/pricingApi.js';

export default function PricingRules() {
  const { can } = useAuth();
  const [rules, setRules] = useState([]);
  const [error, setError] = useState('');

  const load = () => getRules().then((r) => setRules(r.data)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);

  return (
    <>
      <div className="card">
        <h1>Quy tắc giá</h1>
        <FormError message={error} />
        <RuleTable rules={rules} />
      </div>
      {can('pricing:manage') && <RuleForm onCreated={load} />}
    </>
  );
}
