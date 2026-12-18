// Thông báo lỗi nằm ngoài <label> để tên ô nhập không bị lẫn câu lỗi
export function Field({ label, error, name, ...input }) {
  const id = `f-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} name={name} aria-invalid={!!error} aria-describedby={error ? `${id}-err` : undefined} {...input} />
      {error && <span className="err" id={`${id}-err`}>{error}</span>}
    </div>
  );
}

export const FormError = ({ message }) => (message ? <div className="form-err">{message}</div> : null);

export const StatusBadge = ({ status }) => <span className={`badge ${status}`}>{status}</span>;

export const Denied = () => (
  <div className="card">
    <h1>Không có quyền</h1>
    <p className="muted">Bạn không có quyền xem trang này.</p>
  </div>
);

export const fmtDate = (d) => new Date(d).toLocaleString('vi-VN');

const RESOURCE_LABELS = {
  profile: 'Hồ sơ', store: 'Cửa hàng', account: 'Tài khoản', role: 'Vai trò', permission: 'Quyền',
  plant: 'Cây cảnh', inventory: 'Kho', consultation: 'Tư vấn', report: 'Báo cáo',
};
export const resourceLabel = (r) => RESOURCE_LABELS[r] || r;

export function TextArea({ label, error, name, ...input }) {
  const id = `f-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <textarea id={id} name={name} rows="3" aria-invalid={!!error} {...input} />
      {error && <span className="err">{error}</span>}
    </div>
  );
}

export function Select({ label, error, name, options, ...input }) {
  const id = `f-${name}`;
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <select id={id} name={name} aria-invalid={!!error} {...input}>
        {options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
      </select>
      {error && <span className="err">{error}</span>}
    </div>
  );
}

export const fmtMoney = (v) => `${new Intl.NumberFormat('vi-VN').format(v ?? 0)} ₫`;
export const ActiveBadge = ({ active }) => <span className={`badge ${active ? '' : 'locked'}`}>{active ? 'Đang dùng' : 'Ngưng'}</span>;
