const { randomUUID } = require('crypto');
const { HttpError } = require('../../errors');
const repository = require('../../repositories/salesRepository');
const sessions = require('../../repositories/posSessionStore');
const { createSale } = require('./checkoutService');
const { catalogStoreIds, itemKey } = require('./common');
const { transaction } = require('../../utils/transaction');

// Redis chỉ giữ giỏ hàng và khóa. Phiên đã thanh toán hay chưa do PostgreSQL quyết định.
// Mỗi thao tác trên phiên của một nhân viên phải xếp hàng bằng advisory lock.
const withSession = (store, account, work) => transaction(async (db) => {
  await repository.lockRequest(db, store.id, `session:${account.id}`);
  return work(db, await sessions.read(store.id, account.id));
});

async function create(store, account) {
  const session = { sessionId: randomUUID(), idempotencyKey: randomUUID(), version: 1, paymentMethod: 'cash', items: [] };
  await sessions.write(store.id, account.id, session);
  return session;
}

const paidOrder = (db, store, session) => repository.findOrderByKey(db, store.id, session.idempotencyKey);

// Không trả idempotencyKey ra ngoài.
const view = ({ idempotencyKey, ...session }, order) => ({
  ...session,
  status: order ? 'completed' : 'open',
  order: order ? { id: order.id, code: order.code, totalAmount: String(order.total_amount), status: order.status } : null,
});

function assertCurrent(session, input) {
  if (!session || session.sessionId !== input.sessionId || session.version !== input.version) {
    throw new HttpError(409, 'SESSION_CHANGED', 'Giỏ hàng đã thay đổi ở nơi khác, vui lòng kiểm tra lại');
  }
}

const get = (store, account) => withSession(store, account, async (db, current) => {
  const session = current || await create(store, account);
  return view(session, await paidOrder(db, store, session));
});

const update = (store, account, input) => withSession(store, account, async (db, session) => {
  assertCurrent(session, input);
  if (await paidOrder(db, store, session)) {
    throw new HttpError(409, 'SESSION_COMPLETED', 'Đơn của phiên này đã thanh toán');
  }
  const seen = new Set();
  const items = [];
  for (const { itemType, itemId, quantity } of input.items) {
    const key = itemKey({ itemType, itemId });
    if (seen.has(key)) throw new HttpError(400, 'VALIDATION_ERROR', 'Sản phẩm bị lặp trong giỏ hàng');
    seen.add(key);
    const product = await repository.findItem(db, catalogStoreIds(store), store.id, itemType, itemId);
    if (!product) throw new HttpError(404, 'ITEM_NOT_FOUND', 'Một mặt hàng không còn bán tại cửa hàng này');
    items.push({ itemType, itemId, quantity, name: product.name, sku: product.sku,
      price: String(product.price), stock: String(product.stock) });
  }
  const next = { ...session, version: session.version + 1, paymentMethod: input.paymentMethod, items };
  await sessions.write(store.id, account.id, next);
  return view(next, null);
});

const checkout = (store, account, input) => withSession(store, account, async (db, session) => {
  // Gửi lại sau khi mất phản hồi: cùng sessionId thì nhận đúng đơn đã tạo.
  if (session?.sessionId === input.sessionId) {
    const order = await paidOrder(db, store, session);
    if (order) return view(session, order).order;
  }
  assertCurrent(session, input);
  if (!session.items.length) throw new HttpError(400, 'VALIDATION_ERROR', 'Giỏ hàng đang trống');
  return createSale(db, { store, account, body: session });
});

// Bỏ giỏ hiện tại hoặc bắt đầu đơn mới. Tab cũ gửi sessionId cũ sẽ không xóa nhầm phiên mới.
const reset = (store, account, input) => withSession(store, account, async (db, current) => {
  const session = !current || current.sessionId === input.sessionId ? await create(store, account) : current;
  return view(session, await paidOrder(db, store, session));
});

module.exports = { get, update, checkout, reset };
