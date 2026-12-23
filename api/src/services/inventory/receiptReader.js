const { HttpError } = require('../../errors');
const { camelize } = require('../../lib');
const repository = require('../../repositories/inventoryRepository');

const NOT_FOUND = 'Không tìm thấy phiếu nhập';

async function getReceiptOrThrow(id, storeId, db, lock = false) {
  const receipt = await repository.findReceipt(id, storeId, db, lock);
  if (!receipt) throw new HttpError(404, 'NOT_FOUND', NOT_FOUND);
  return receipt;
}

async function buildReceiptDto(receipt, db) {
  const rows = await repository.findReceiptItems(receipt.id, db);
  const items = rows.map(camelize);
  return {
    ...camelize({ ...receipt, store_id: undefined }),
    items,
    totalQuantity: items.reduce((sum, item) => sum + item.quantity, 0),
    totalAmount: items.reduce((sum, item) => sum + item.quantity * item.unitCost, 0),
  };
}

module.exports = { getReceiptOrThrow, buildReceiptDto };
