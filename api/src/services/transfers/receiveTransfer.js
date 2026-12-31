const { HttpError } = require('../../errors');
const { transaction } = require('../../utils/transaction');
const transfers = require('../../repositories/transferRepository');
const stock = require('../../repositories/stockRepository');

// Phải khai số thực nhận cho đúng và đủ mọi dòng của phiếu
function matchLines(lines, received) {
  const byId = new Map(received.map((r) => [r.lineId, r]));
  if (byId.size !== lines.length || lines.some((line) => !byId.has(line.id))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Cần nhập số thực nhận cho đủ mọi dòng của phiếu');
  }
  return lines.map((line) => ({ ...line, ...byId.get(line.id) }));
}

async function receiveTransfer({ id, body, store, account }) {
  return transaction(async (db) => {
    const transfer = await transfers.lockTransfer(db, id);
    if (!transfer || Number(transfer.to_store_id) !== Number(store.id)) {
      throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy phiếu điều chuyển');
    }
    if (transfer.status !== 'IN_TRANSIT') {
      throw new HttpError(409, 'INVALID_STATUS', 'Phiếu không ở trạng thái đang vận chuyển');
    }

    const lines = matchLines(await transfers.listLines(db, id), body.lines);
    await transfers.setReceivedQuantities(db, lines);

    const items = lines.map((line) => ({ ...line, quantity: line.receivedQuantity }));
    await stock.increaseStock(db, store.id, items);
    await stock.recordMovements(db, {
      storeId: store.id, items, direction: 1, reason: 'transfer_in', refId: id,
    });

    const mismatched = lines.filter((line) => line.receivedQuantity !== line.quantity);
    await transfers.insertDiscrepancies(db, id, mismatched);

    const status = mismatched.length === 0 ? 'RECEIVED' : 'RECEIVED_WITH_DISCREPANCY';
    await transfers.markReceived(db, id, status, account.id);
    return { id, status };
  });
}

module.exports = { receiveTransfer };
