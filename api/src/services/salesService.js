const { HttpError } = require('../errors');
const { camelize } = require('../lib');
const repository = require('../repositories/salesRepository');
const { transaction } = require('../utils/transaction');

const catalogStoreIds = (store) => [store.id, store.parent_id].filter(Boolean);

async function getItems(store, query) {
  const rows = await repository.listItems(catalogStoreIds(store), store.id, query.q);
  return rows.map(camelize);
}

// Mọi giao dịch khóa tồn kho theo cùng một thứ tự: cây (theo id) rồi phụ kiện (theo id),
// khớp với thứ tự của luồng nhập kho để không deadlock.
const lockOrder = (a, b) => b.itemType.localeCompare(a.itemType) || a.itemId - b.itemId;
const signature = (paymentMethod, items) => JSON.stringify([paymentMethod,
  items.map((i) => `${i.itemType}:${i.itemId}:${i.quantity}`).sort()]);

async function getOrders(store) {
  const rows = await repository.listOrders(store.id);
  return rows.map(camelize);
}

// Yêu cầu gửi lại: trả đúng đơn đã tạo thay vì báo lỗi.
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

async function checkout({ body, store, account }) {
  const keys = new Set();
  for (const item of body.items) {
    const key = `${item.itemType}:${item.itemId}`;
    if (keys.has(key)) throw new HttpError(400, 'VALIDATION_ERROR', 'Sản phẩm bị lặp trong giỏ hàng', { items: 'Không thêm trùng mặt hàng; hãy tăng số lượng của dòng hiện có' });
    keys.add(key);
  }

  return transaction(async (db) => {
      // Các request cùng khóa phải xếp hàng, request sau sẽ thấy đơn của request trước.
      await repository.lockRequest(db, store.id, body.idempotencyKey);
      const existing = await replay(db, store, body);
      if (existing) return existing;

      // Khóa theo thứ tự cố định để giảm nguy cơ deadlock khi nhiều đơn chứa cùng mặt hàng.
      const sorted = [...body.items].sort(lockOrder);
      const locked = new Map();
      for (const requested of sorted) {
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
        locked.set(`${requested.itemType}:${requested.itemId}`, {
          itemType: requested.itemType, itemId: requested.itemId,
          name: product.name, sku: product.sku,
          quantity: requested.quantity, unitPrice: unitPrice.toString(),
          lineTotal: (unitPrice * BigInt(requested.quantity)).toString(),
        });
      }

      const items = body.items.map((item) => locked.get(`${item.itemType}:${item.itemId}`));
      const totalAmount = items.reduce((sum, item) => sum + BigInt(item.lineTotal), 0n).toString();
      const order = await repository.createOrder(db, {
        storeId: store.id, idempotencyKey: body.idempotencyKey,
        paymentMethod: body.paymentMethod, totalAmount, accountId: account.id,
      });
      await repository.insertOrderItems(db, order.id, items);
      for (const item of sorted) {
        const updated = await repository.decreaseStock(db, store.id, item);
        if (!updated) throw new HttpError(409, 'INSUFFICIENT_STOCK', 'Tồn kho đã thay đổi, vui lòng tải lại giỏ hàng');
      }
      return { ...camelize(order), totalAmount, items: items.map((item) => ({
        itemType: item.itemType, itemId: item.itemId, name: item.name,
        sku: item.sku, quantity: item.quantity, unitPrice: item.unitPrice, lineTotal: item.lineTotal,
      })) };
  });
}

async function cancelOrder({ id, store, account }) {
  return transaction(async (db) => {
    const order = await repository.findOrderForUpdate(db, id, store.id);
    if (!order) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy đơn hàng');
    if (order.status !== 'completed') throw new HttpError(409, 'ORDER_ALREADY_CANCELLED', 'Đơn hàng đã được hủy');
    const items = await repository.getOrderItems(db, id);
    const sortable = items.map((i) => ({ ...i, itemType: i.item_type, itemId: Number(i.item_id) })).sort(lockOrder);
    for (const item of sortable) await repository.restoreStock(db, store.id, item);
    await repository.markCancelled(db, id, account.id);
    return { id, status: 'cancelled', restoredItems: items.length };
  });
}

module.exports = { getItems, getOrders, checkout, cancelOrder };
