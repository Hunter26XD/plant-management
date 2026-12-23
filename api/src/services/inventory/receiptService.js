const { HttpError } = require('../../errors');
const repository = require('../../repositories/inventoryRepository');
const { transaction } = require('../../utils/transaction');
const { getReceiptOrThrow, buildReceiptDto } = require('./receiptReader');
const { assertCanModify } = require('./receiptRules');
const { validateItems } = require('./receiptItemsValidator');

async function createReceipt({ body, store, account }) {
  await validateItems(body.items, store);

  try {
    const receipt = await transaction(async (db) => {
      const receiptId = await repository.createReceipt(db, {
        storeId: store.id,
        code: body.code,
        supplier: body.supplier,
        note: body.note,
        accountId: account.id,
      });
      await repository.insertReceiptItems(db, receiptId, body.items);
      return getReceiptOrThrow(receiptId, store.id, db);
    });
    return buildReceiptDto(receipt);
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
  if (body.items) await validateItems(body.items, store);

  const receipt = await transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);
    assertCanModify(account, storePermissions, current);

    await repository.updateReceiptDetails(db, current.id, body);
    if (body.items) {
      await repository.deleteReceiptItems(db, current.id);
      await repository.insertReceiptItems(db, current.id, body.items);
    }

    return getReceiptOrThrow(current.id, store.id, db);
  });

  return buildReceiptDto(receipt);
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
