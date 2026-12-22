import { fmtMoney } from '../../components.jsx';
import ReceiptSummary from './ReceiptSummary.jsx';
import ItemPicker from './ItemPicker.jsx';

export default function ReceiptItems({
  lines,
  editable,
  errors,
  takenKeys,
  onPick,
  onLineChange,
  onRemoveLine,
  totalQuantity,
  totalAmount,
}) {
  return (
    <div className="card">
      <h2>Mặt hàng nhập</h2>
      {editable && <ItemPicker takenKeys={takenKeys} onPick={onPick} />}
      {errors.items && <div className="form-err">{errors.items}</div>}

      {lines.length === 0 ? (
        <p className="muted">Chưa có mặt hàng nào.</p>
      ) : (
        <table>
          <thead>
            <tr>
              <th>Mặt hàng</th><th>Số lượng</th><th>Giá nhập (đồng)</th><th>Thành tiền</th><th />
            </tr>
          </thead>
          <tbody>
            {lines.map((line, index) => {
              const error = errors[`items.${index}.quantity`]
                || errors[`items.${index}.unitCost`]
                || errors[`items.${index}.variantId`]
                || errors[`items.${index}.accessoryId`];

              return (
                <tr key={line.key}>
                  <td>
                    {line.name} {line.sku && <span className="muted">({line.sku})</span>}
                    {error && <div className="err">{error}</div>}
                  </td>
                  <td>
                    <input
                      className="line-input"
                      type="number"
                      min="1"
                      aria-label={`Số lượng ${line.name}`}
                      value={line.quantity}
                      disabled={!editable}
                      onChange={(event) => onLineChange(line.key, 'quantity', event.target.value)}
                    />
                    {line.unit && <span className="muted"> {line.unit}</span>}
                  </td>
                  <td>
                    <input
                      className="line-input"
                      type="number"
                      min="0"
                      aria-label={`Giá nhập ${line.name}`}
                      value={line.unitCost}
                      disabled={!editable}
                      onChange={(event) => onLineChange(line.key, 'unitCost', event.target.value)}
                    />
                  </td>
                  <td>{fmtMoney((Number(line.quantity) || 0) * (Number(line.unitCost) || 0))}</td>
                  <td>
                    {editable && (
                      <button type="button" className="link" onClick={() => onRemoveLine(line.key)}>
                        Bỏ
                      </button>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
      <ReceiptSummary totalQuantity={totalQuantity} totalAmount={totalAmount} />
    </div>
  );
}
