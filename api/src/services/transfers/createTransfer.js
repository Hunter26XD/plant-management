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

    const usableBySource = await repository.countUsableItems(db, catalogStoreIds(store), body.lines);
    const usableByTarget = await repository.countUsableItems(db, catalogStoreIds(target), body.lines);
    if (usableBySource !== body.lines.length || usableByTarget !== body.lines.length) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Có mặt hàng không thuộc danh mục của cả hai chi nhánh');
    }

    const transfer = await repository.insertTransfer(db, {
      fromStoreId: store.id, toStoreId: target.id, accountId: account.id,
    });
    await repository.insertLines(db, transfer.id, body.lines);

    return { ...transfer, lines: await repository.listLines(db, transfer.id) };
  });
}

module.exports = { createTransfer };
