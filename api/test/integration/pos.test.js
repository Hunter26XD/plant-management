const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

describe('POS', () => {
  let app; let db; let storeId; let manager; let staff;
  before(async () => {
    app = await h.startApp();
    ({ db } = app);
    storeId = await h.createStore(db);
    manager = await h.userWithRole(db, 'store_manager', storeId);
    staff = await h.userWithRole(db, 'sales_staff', storeId);
  });
  after(() => app?.stop());

  const pay = (api, body) => api('POST', '/sales/session/checkout', body);
  const orderCount = async () => Number((await db.query('SELECT count(*) n FROM sales_orders')).rows[0].n);

  it('danh mục trả sản phẩm kèm tồn kho', async () => {
    const id = await h.createProduct(db, storeId, 7);
    const res = await staff('GET', '/sales/items');
    assert.equal(res.status, 200);
    assert.equal(Number(res.data.find((i) => Number(i.itemId) === id).stock), 7);
  });

  it('tải lại phiên vẫn còn giỏ và không lộ idempotency key', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const cart = await h.fillCart(staff, id, 2);
    const { data } = await staff('GET', '/sales/session');
    assert.equal(data.sessionId, cart.sessionId);
    assert.equal(data.items[0].quantity, 2);
    assert.equal(data.idempotencyKey, undefined);
  });

  it('thanh toán trừ kho, gửi lại nhận cùng đơn', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const cart = await h.fillCart(staff, id, 2);
    const before = await orderCount();
    const [a, b] = await Promise.all([pay(staff, cart), pay(staff, cart)]);
    assert.equal(a.status, 201);
    assert.equal(a.data.id, b.data.id);
    assert.equal(await orderCount(), before + 1);
    assert.equal(await h.stockOf(db, storeId, id), 3);
  });

  it('hai nhân viên tranh hàng cuối: chỉ một người mua được', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const first = await h.fillCart(staff, id, 4);
    const second = await h.fillCart(manager, id, 4);
    const results = await Promise.all([pay(staff, first), pay(manager, second)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal(results.find((r) => r.status === 409).error.code, 'INSUFFICIENT_STOCK');
    assert.equal(await h.stockOf(db, storeId, id), 1);
  });

  it('từ chối giỏ cũ (version cũ)', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const cart = await h.fillCart(staff, id, 1);
    const res = await pay(staff, { ...cart, version: cart.version - 1 });
    assert.equal(res.error.code, 'SESSION_CHANGED');
  });

  it('hủy đơn đồng thời chỉ hoàn kho một lần', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const order = (await pay(staff, await h.fillCart(staff, id, 3))).data;
    const cancel = () => manager('POST', `/sales/orders/${order.id}/cancel`);
    const results = await Promise.all([cancel(), cancel()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await h.stockOf(db, storeId, id), 5);
  });

  it('phân quyền: sales_staff không hủy được, warehouse_staff không bán được', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const order = (await pay(staff, await h.fillCart(staff, id, 1))).data;
    assert.equal((await staff('POST', `/sales/orders/${order.id}/cancel`)).status, 403);
    const warehouse = await h.userWithRole(db, 'warehouse_staff', storeId);
    assert.equal((await warehouse('GET', '/sales/items')).status, 403);
    assert.equal((await warehouse('GET', '/sales/session')).status, 403);
  });

  it('không thấy và không hủy được đơn của cửa hàng khác', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const order = (await pay(staff, await h.fillCart(staff, id, 1))).data;
    const other = await h.userWithRole(db, 'store_manager', await h.createStore(db, 'Cửa hàng khác'));
    assert.equal((await other('GET', '/sales/orders')).data.length, 0);
    assert.equal((await other('POST', `/sales/orders/${order.id}/cancel`)).status, 404);
  });

  it('bán và xác nhận nhập kho song song không deadlock', async () => {
    const acc = await h.createProduct(db, storeId, 100);
    const plant = (await db.query("INSERT INTO plants(store_id,name) VALUES($1,'Cây test') RETURNING id", [storeId])).rows[0].id;
    const variant = Number((await db.query(
      "INSERT INTO plant_variants(plant_id,name,sku,price) VALUES($1,'Nhỏ','T-1',1000) RETURNING id", [plant])).rows[0].id);
    await db.query('INSERT INTO stock_levels(store_id,variant_id,quantity) VALUES($1,$2,100)', [storeId, variant]);
    for (let i = 0; i < 15; i += 1) {
      const receipt = await manager('POST', '/inventory/receipts', { items: [
        { variantId: variant, quantity: 1, unitCost: 1 }, { accessoryId: acc, quantity: 1, unitCost: 1 }] });
      const { data: current } = await staff('GET', '/sales/session');
      const fresh = current.status === 'completed'
        ? (await staff('DELETE', '/sales/session', { sessionId: current.sessionId })).data : current;
      const { data: cart } = await staff('PUT', '/sales/session', {
        sessionId: fresh.sessionId, version: fresh.version, paymentMethod: 'cash',
        items: [{ itemType: 'variant', itemId: variant, quantity: 1 }, { itemType: 'accessory', itemId: acc, quantity: 1 }],
      });
      const [confirmed, paid] = await Promise.all([
        manager('POST', `/inventory/receipts/${receipt.data.id}/confirm`),
        pay(staff, { sessionId: cart.sessionId, version: cart.version })]);
      assert.deepEqual([confirmed.status, paid.status], [200, 201]);
    }
  });
});
