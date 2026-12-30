const { HttpError } = require('../../errors');
const { transaction } = require('../../utils/transaction');
const { catalogStoreIds } = require('../../utils/catalogStores');
const repository = require('../../repositories/transferRepository');

// Chỉ điều chuyển trong cùng một chuỗi (cửa hàng chính và các chi nhánh)
const chainOf = (store) => Number(store.parent_id ?? store.id);

async function createTransfer({ body, store, account }) {
  return transaction(async (db) => {
    const target = await repository.findStore(db, body.toStoreId);
    const sameChain = target && chainOf(target) === chainOf(store);
    if (!sameChain || Number(target.id) === Number(store.id) || target.status !== 'active') {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Chi nhánh nhận không hợp lệ');
    }

    for (const line of body.lines) {
      const usableByBoth = await repository.itemExists(db, catalogStoreIds(store), line)
        && await repository.itemExists(db, catalogStoreIds(target), line);
      if (!usableByBoth) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'Có mặt hàng không thuộc danh mục của cả hai chi nhánh');
      }
    }

    const transfer = await repository.insertTransfer(db, {
      fromStoreId: store.id, toStoreId: target.id, accountId: account.id,
    });
    for (const line of body.lines) await repository.insertLine(db, transfer.id, line);

    return { ...transfer, lines: await repository.listLines(db, transfer.id) };
  });
}

module.exports = { createTransfer };
