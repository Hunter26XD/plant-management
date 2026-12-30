const { HttpError } = require('../../errors');
const { transaction } = require('../../utils/transaction');
const transfers = require('../../repositories/transferRepository');
const stock = require('../../repositories/stockRepository');
const { lockOrder } = require('../sales/common');

// Phải khai số thực nhận cho đúng và đủ mọi dòng của phiếu
function matchLines(lines, received) {
  const byId = new Map(received.map((r) => [r.lineId, r]));
  if (byId.size !== lines.length || lines.some((line) => !byId.has(line.id))) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Cần nhập số thực nhận cho đủ mọi dòng của phiếu');
  }
  return lines.map((line) => ({ ...line, ...byId.get(line.id) })).sort(lockOrder);
}

async function receiveLine(db, { transferId, storeId, line }) {
  const { receivedQuantity: quantity } = line;
  await transfers.setReceivedQuantity(db, line.id, quantity);

  if (quantity > 0) {
    await stock.increaseStock(db, storeId, { ...line, quantity });
    await stock.recordMovement(db, {
      ...line, storeId, delta: quantity, reason: 'transfer_in', refId: transferId,
    });
  }

  const matched = quantity === line.quantity;
  if (!matched) {
    await transfers.insertDiscrepancy(db, transferId, {
      lineId: line.id, sent: line.quantity, received: quantity, reason: line.reason ?? null,
    });
  }
  return matched;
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
    let allMatched = true;
    for (const line of lines) {
      const matched = await receiveLine(db, { transferId: id, storeId: store.id, line });
      allMatched = allMatched && matched;
    }

    const status = allMatched ? 'RECEIVED' : 'RECEIVED_WITH_DISCREPANCY';
    await transfers.markReceived(db, id, status, account.id);
    return { id, status };
  });
}

module.exports = { receiveTransfer };
