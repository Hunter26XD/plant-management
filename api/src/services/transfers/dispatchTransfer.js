const { HttpError } = require('../../errors');
const { transaction } = require('../../utils/transaction');
const transfers = require('../../repositories/transferRepository');
const stock = require('../../repositories/stockRepository');

async function dispatchTransfer({ id, store, account }) {
  return transaction(async (db) => {
    const transfer = await transfers.lockTransfer(db, id);
    if (!transfer || Number(transfer.from_store_id) !== Number(store.id)) {
      throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy phiếu điều chuyển');
    }
    if (transfer.status !== 'DRAFT') {
      throw new HttpError(409, 'INVALID_STATUS', 'Phiếu này đã được xuất kho');
    }

    const lines = await transfers.listLines(db, id);
    if (!(await stock.decreaseStock(db, store.id, lines))) {
      throw new HttpError(409, 'INSUFFICIENT_STOCK', 'Không đủ tồn kho để xuất');
    }
    await stock.recordMovements(db, {
      storeId: store.id, items: lines, direction: -1, reason: 'transfer_out', refId: id,
    });

    await transfers.markDispatched(db, id, account.id);
    return { id, status: 'IN_TRANSIT' };
  });
}

module.exports = { dispatchTransfer };
