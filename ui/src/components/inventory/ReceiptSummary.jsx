import { fmtMoney } from '../../components.jsx';

export default function ReceiptSummary({ totalQuantity, totalAmount }) {
  return (
    <div className="totals">
      <span>Tổng số lượng: {totalQuantity}</span>
      <span>Tổng tiền: {fmtMoney(totalAmount)}</span>
    </div>
  );
}
