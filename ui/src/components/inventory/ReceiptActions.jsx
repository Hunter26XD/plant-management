export default function ReceiptActions({
  isNew,
  isDraft,
  editable,
  canConfirm,
  dirty,
  busy,
  onSave,
  onConfirm,
  onDelete,
}) {
  if (!isDraft) return null;

  return (
    <div className="card">
      <div className="savebar">
        {editable && <button onClick={onSave} disabled={busy || !dirty}>Lưu nháp</button>}
        {!isNew && canConfirm && <button onClick={onConfirm} disabled={dirty || busy}>Xác nhận nhập kho</button>}
        {!isNew && editable && <button className="danger" onClick={onDelete}>Xóa phiếu</button>}
      </div>
      {!isNew && canConfirm && dirty && (
        <p className="muted">Hãy lưu nháp trước khi xác nhận nhập kho.</p>
      )}
      {!isNew && !canConfirm && (
        <p className="muted">Chỉ quản lý hoặc chủ cửa hàng (quyền inventory:confirm) mới xác nhận nhập kho được.</p>
      )}
    </div>
  );
}
