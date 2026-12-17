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
