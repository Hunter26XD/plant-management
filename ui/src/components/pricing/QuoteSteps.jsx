import { fmtMoney } from '../../components.jsx';
import { RULE_TYPES } from '../../pages/ruleTypes.js';

export default function QuoteSteps({ quote }) {
  return (
    <div className="card">
      <table>
        <thead><tr><th>Bước</th><th>Trước</th><th>Thay đổi</th><th>Sau</th></tr></thead>
        <tbody>
          <tr><td>Giá gốc</td><td /><td /><td>{fmtMoney(quote.base)}</td></tr>
          {quote.steps.map((s) => (
            <tr key={s.rule}>
              <td>{RULE_TYPES[s.rule]?.label || s.rule}</td>
              <td>{fmtMoney(s.before)}</td>
              <td>{s.after > s.before ? '+' : ''}{fmtMoney(s.after - s.before)}</td>
              <td>{fmtMoney(s.after)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="totals"><span>Tổng</span><span>{fmtMoney(quote.total)}</span></div>
    </div>
  );
}
