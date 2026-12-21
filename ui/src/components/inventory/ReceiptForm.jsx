import { Field, TextArea } from '../../components.jsx';

export default function ReceiptForm({ supplier, note, errors, disabled, onSupplierChange, onNoteChange }) {
  return (
    <div className="card">
      <div className="row">
        <Field
          label="Nhà cung cấp"
          name="supplier"
          value={supplier}
          disabled={disabled}
          onChange={(event) => onSupplierChange(event.target.value)}
          error={errors.supplier}
        />
      </div>
      <TextArea
        label="Ghi chú"
        name="note"
        value={note}
        disabled={disabled}
        onChange={(event) => onNoteChange(event.target.value)}
        error={errors.note}
      />
    </div>
  );
}
