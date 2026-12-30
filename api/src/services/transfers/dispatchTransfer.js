const { HttpError } = require('../../errors');
const { transaction } = require('../../utils/transaction');
const transfers = require('../../repositories/transferRepository');
const stock = require('../../repositories/stockRepository');
const { lockOrder } = require('../sales/common');

async function dispatchTransfer({ id, store, account }) {
  return transaction(async (db) => {
    const transfer = await transfers.lockTransfer(db, id);
    if (!transfer || Number(transfer.from_store_id) !== Number(store.id)) {
      throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy phiếu điều chuyển');
    }
    if (transfer.status !== 'DRAFT') {
      throw new HttpError(409, 'INVALID_STATUS', 'Phiếu này đã được xuất kho');
    }

    // Khóa tồn theo cùng thứ tự với bán hàng để tránh deadlock
    const lines = (await transfers.listLines(db, id)).sort(lockOrder);
    for (const line of lines) {
      if (!(await stock.decreaseStock(db, store.id, line))) {
        throw new HttpError(409, 'INSUFFICIENT_STOCK', 'Không đủ tồn kho để xuất', { lineId: line.id });
      }
      await stock.recordMovement(db, {
        ...line, storeId: store.id, delta: -line.quantity, reason: 'transfer_out', refId: id,
      });
    }

    await transfers.markDispatched(db, id, account.id);
    return { id, status: 'IN_TRANSIT' };
  });
}

module.exports = { dispatchTransfer };
