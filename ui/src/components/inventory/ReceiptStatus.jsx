export function ReceiptStatus({ status }) {
  const confirmed = status === 'confirmed';
  return (
    <span className={`badge ${confirmed ? '' : 'draft'}`}>
      {confirmed ? 'Đã nhập kho' : 'Nháp'}
    </span>
  );
}

export default ReceiptStatus;
