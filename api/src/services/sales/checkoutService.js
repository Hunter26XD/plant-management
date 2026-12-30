const { HttpError } = require('../../errors');
const { camelize } = require('../../lib');
const repository = require('../../repositories/salesRepository');
const stock = require('../../repositories/stockRepository');
const { catalogStoreIds, lockOrder, itemKey } = require('./common');

const signature = (paymentMethod, items) => JSON.stringify([paymentMethod,
  items.map((i) => `${itemKey(i)}:${i.quantity}`).sort()]);

// Yêu cầu gửi lại: trả đúng đơn đã tạo thay vì tạo đơn mới.
async function replay(db, store, body) {
  const order = await repository.findOrderByKey(db, store.id, body.idempotencyKey);
  if (!order) return null;
  const items = (await repository.getOrderItems(db, order.id)).map((i) => ({
    itemType: i.item_type, itemId: Number(i.item_id), name: i.item_name, sku: i.sku,
    quantity: i.quantity, unitPrice: String(i.unit_price), lineTotal: String(i.line_total),
  }));
  if (signature(order.payment_method, items) !== signature(body.paymentMethod, body.items)) {
    throw new HttpError(409, 'IDEMPOTENCY_KEY_REUSED', 'Mã yêu cầu đã dùng cho một đơn khác. Hãy kiểm tra danh sách đơn.');
  }
  return { ...camelize(order), totalAmount: String(order.total_amount), items };
}

// Khóa một dòng tồn kho, kiểm tra đủ hàng và tính tiền theo giá trong database.
async function lockLine(db, store, requested) {
  const product = await repository.findItem(db, catalogStoreIds(store), store.id,
    requested.itemType, requested.itemId, true);
  if (!product) throw new HttpError(404, 'ITEM_NOT_FOUND', 'Một mặt hàng không còn tồn tại hoặc không thuộc cửa hàng này');
  const stock = BigInt(product.stock);
  if (stock < BigInt(requested.quantity)) {
    throw new HttpError(409, 'INSUFFICIENT_STOCK', `Không đủ tồn kho cho ${product.name}`, {
      itemId: requested.itemId, available: stock.toString(), requested: requested.quantity,
    });
  }
  const unitPrice = BigInt(product.price);
  return {
    itemType: requested.itemType, itemId: requested.itemId, name: product.name, sku: product.sku,
    quantity: requested.quantity, unitPrice: unitPrice.toString(),
    lineTotal: (unitPrice * BigInt(requested.quantity)).toString(),
  };
}

// Cố ý tuần tự: mỗi dòng được khóa theo thứ tự cố định và dùng chung một kết nối
async function lockLines(db, store, requestedItems) {
  const locked = new Map();
  for (const requested of [...requestedItems].sort(lockOrder)) {
    locked.set(itemKey(requested), await lockLine(db, store, requested));
  }
  return requestedItems.map((item) => locked.get(itemKey(item))); // giữ thứ tự của giỏ
}

async function decreaseStock(db, store, items, orderId) {
  if (!(await stock.decreaseStock(db, store.id, items))) {
    throw new HttpError(409, 'INSUFFICIENT_STOCK', 'Tồn kho đã thay đổi, vui lòng tải lại giỏ hàng');
  }
  await stock.recordMovements(db, {
    storeId: store.id, items, direction: -1, reason: 'sale', refId: orderId,
  });
}

// Chạy trong transaction của người gọi.
async function createSale(db, { body, store, account }) {
  await repository.lockRequest(db, store.id, body.idempotencyKey);
  const existing = await replay(db, store, body);
  if (existing) return existing;

  const items = await lockLines(db, store, body.items);
  const totalAmount = items.reduce((sum, item) => sum + BigInt(item.lineTotal), 0n).toString();
  const order = await repository.createOrder(db, {
    storeId: store.id, idempotencyKey: body.idempotencyKey,
    paymentMethod: body.paymentMethod, totalAmount, accountId: account.id,
  });
  await repository.insertOrderItems(db, order.id, items);
  await decreaseStock(db, store, items, order.id);
  return { ...camelize(order), totalAmount, items };
}

module.exports = { createSale };
