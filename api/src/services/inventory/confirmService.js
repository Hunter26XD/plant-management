const { HttpError } = require('../../errors');
const repository = require('../../repositories/inventoryRepository');
const { transaction } = require('../../utils/transaction');
const { getReceiptOrThrow, buildReceiptDto } = require('./receiptReader');

async function confirmReceipt({ id, store, account }) {
  const receipt = await transaction(async (db) => {
    const current = await getReceiptOrThrow(id, store.id, db, true);

    if (current.status !== 'draft') {
      throw new HttpError(409, 'ALREADY_CONFIRMED', 'Phiếu này đã được nhập kho rồi');
    }

    const itemCount = await repository.countReceiptItems(db, current.id);
    if (!itemCount) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Phiếu chưa có mặt hàng nào', {
        items: 'Cần ít nhất một mặt hàng',
      });
    }

    await repository.increaseVariantStock(db, store.id, current.id);
    await repository.increaseAccessoryStock(db, store.id, current.id);
    await repository.markReceiptConfirmed(db, current.id, account.id);

    return getReceiptOrThrow(current.id, store.id, db);
  });

  return buildReceiptDto(receipt);
}

module.exports = { confirmReceipt };
