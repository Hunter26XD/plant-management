const { HttpError } = require('../../errors');
const { camelize } = require('../../lib');
const repository = require('../../repositories/salesRepository');
const stock = require('../../repositories/stockRepository');
const { transaction } = require('../../utils/transaction');
const { lockOrder } = require('./common');

async function getOrders(store) {
  const rows = await repository.listOrders(store.id);
  return rows.map(camelize);
}

async function cancelOrder({ id, store, account }) {
  return transaction(async (db) => {
    const order = await repository.findOrderForUpdate(db, id, store.id);
    if (!order) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng');
    if (order.status !== 'completed') throw new HttpError(409, 'ORDER_ALREADY_CANCELLED', 'Đơn hàng đã được hủy');
    const items = await repository.getOrderItems(db, id);
    const sorted = items
      .map((i) => ({ itemType: i.item_type, itemId: Number(i.item_id), quantity: i.quantity }))
      .sort(lockOrder);
    for (const item of sorted) {
      await stock.increaseStock(db, store.id, item);
      await stock.recordMovement(db, {
        ...item, storeId: store.id, delta: item.quantity, reason: 'sale_cancel', refId: id,
      });
    }
    await repository.markCancelled(db, id, account.id);
    return { id, status: 'cancelled', restoredItems: items.length };
  });
}

module.exports = { getOrders, cancelOrder };
