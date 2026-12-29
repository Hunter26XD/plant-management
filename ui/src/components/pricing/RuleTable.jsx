import { fmtDate } from '../../components.jsx';
import { RULE_TYPES } from '../../pages/ruleTypes.js';

function status(r) {
  if (r.active) return ['', 'Đang chạy'];
  return new Date(r.effectiveFrom) > new Date() ? ['draft', 'Chờ hiệu lực'] : ['locked', 'Đã đóng'];
}

export default function RuleTable({ rules }) {
  return (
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
  );
}
