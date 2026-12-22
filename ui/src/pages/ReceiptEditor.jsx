import { Link, useParams } from 'react-router-dom';
import { Denied, FormError, fmtDate } from '../components.jsx';
import ReceiptActions from '../components/inventory/ReceiptActions.jsx';
import ReceiptForm from '../components/inventory/ReceiptForm.jsx';
import ReceiptItems from '../components/inventory/ReceiptItems.jsx';
import ReceiptStatus from '../components/inventory/ReceiptStatus.jsx';
import useReceiptEditor from '../hooks/useReceiptEditor.js';

function ReceiptEditorContent({ id }) {
  const editor = useReceiptEditor(id);

  if (!editor.allowed) return <Denied />;

  if (editor.loadError) {
    return (
      <div className="card">
        <div className="form-err">{editor.loadError}</div>
        <Link to="/inventory/receipts">Quay lại</Link>
      </div>
    );
  }

  if (!editor.isNew && !editor.receipt) return <div className="card">Đang tải...</div>;

  const { receipt } = editor;

  return (
    <>
      <p><Link to="/inventory/receipts">&larr; Danh sách phiếu nhập</Link></p>

      <div className="card">
        <h1>
          {editor.isNew ? 'Tạo phiếu nhập kho' : `Phiếu ${receipt.code}`}
          {!editor.isNew && <> <ReceiptStatus status={receipt.status} /></>}
        </h1>
        <p className="muted">Nhập vào: {editor.store?.name || 'cửa hàng đang chọn'}</p>

        {!editor.isNew && receipt.status === 'confirmed' && (
          <p className="muted">
            Đã nhập kho bởi {receipt.confirmedByName || '—'} lúc {fmtDate(receipt.confirmedAt)}.
            {' '}Phiếu đã nhập kho không sửa được.
          </p>
        )}
        {!editor.isNew && editor.isDraft && (
          <p className="muted">
            Người tạo: {receipt.createdByName || '—'}, lúc {fmtDate(receipt.createdAt)}
          </p>
        )}
        {!editor.isNew && editor.isDraft && !editor.editable && (
          <div className="notice">
            Bạn chỉ xem được phiếu này: chỉ người tạo phiếu hoặc người có quyền xác nhận mới sửa được.
          </div>
        )}
        <FormError message={editor.form.formError} />
      </div>

      <ReceiptForm
        supplier={editor.supplier}
        note={editor.note}
        errors={editor.form.errors}
        disabled={!editor.editable}
        onSupplierChange={editor.setSupplier}
        onNoteChange={editor.setNote}
      />

      <ReceiptItems
        lines={editor.lines}
        editable={editor.editable}
        errors={editor.form.errors}
        takenKeys={editor.takenKeys}
        onPick={editor.addLine}
        onLineChange={editor.updateLine}
        onRemoveLine={editor.removeLine}
        totalQuantity={editor.totalQuantity}
        totalAmount={editor.totalAmount}
      />

      <ReceiptActions
        isNew={editor.isNew}
        isDraft={editor.isDraft}
        editable={editor.editable}
        canConfirm={editor.canConfirm}
        dirty={editor.dirty}
        busy={editor.form.busy}
        onSave={editor.save}
        onConfirm={editor.confirm}
        onDelete={editor.remove}
      />
    </>
  );
}

export default function ReceiptEditor() {
  const { id } = useParams();
  // Đổi id sẽ tạo lại editor, tránh giữ state của phiếu trước đó.
  return <ReceiptEditorContent key={id || 'new'} id={id} />;
}
