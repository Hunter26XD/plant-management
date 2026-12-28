const { HttpError } = require('../../errors');
const repository = require('../../repositories/inventoryRepository');
const { transaction } = require('../../utils/transaction');
const { getReceiptOrThrow, buildReceiptDto } = require('./receiptReader');
const { assertCanModify } = require('./receiptRules');
const { validateItems } = require('./receiptItemsValidator');

async function createReceipt({ body, store, account }) {
  try {
    return await transaction(async (db) => {
      await validateItems(body.items, store, db);
      const receiptId = await repository.createReceipt(db, {
        storeId: store.id,
        code: body.code,
        supplier: body.supplier,
        note: body.note,
        accountId: account.id,
      });
      await repository.insertReceiptItems(db, receiptId, body.items);
      return buildReceiptDto(await getReceiptOrThrow(receiptId, store.id, db), db);
    });
  } catch (error) {
    if (error.code === '23505') {
      throw new HttpError(409, 'CONFLICT', 'Mã phiếu đã tồn tại', {
        code: 'Mã phiếu đã tồn tại',
      });
    }
    throw error;
  }
}

async function updateReceipt({ id, body, store, account, storePermissions }) {
  return transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);
    assertCanModify(account, storePermissions, current);
    if (body.items) await validateItems(body.items, store, db);

    await repository.updateReceiptDetails(db, current.id, body);
    if (body.items) {
      await repository.deleteReceiptItems(db, current.id);
      await repository.insertReceiptItems(db, current.id, body.items);
    }

    // Dựng kết quả khi phiếu còn bị khóa để không lẫn dữ liệu của request khác.
    return buildReceiptDto(await getReceiptOrThrow(current.id, store.id, db), db);
  });
}

async function deleteDraftReceipt({ id, store, account, storePermissions }) {
  await transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);
    assertCanModify(account, storePermissions, current);
    await repository.deleteReceipt(db, current.id);
  });
  return { id, deleted: true };
}

module.exports = { createReceipt, updateReceipt, deleteDraftReceipt };
