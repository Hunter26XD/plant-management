const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

describe('Nhập kho', () => {
  let app; let db; let storeId; let manager; let warehouse; let other; let staff;
  before(async () => {
    app = await h.startApp();
    ({ db } = app);
    storeId = await h.createStore(db);
    manager = await h.userWithRole(db, 'store_manager', storeId);
    warehouse = await h.userWithRole(db, 'warehouse_staff', storeId);
    other = await h.userWithRole(db, 'warehouse_staff', storeId);
    staff = await h.userWithRole(db, 'sales_staff', storeId);
  });
  after(() => app?.stop());

  const line = (accessoryId, quantity = 2) => ({ accessoryId, quantity, unitCost: 100 });
  const draft = async (api = warehouse, extra = {}) => {
    const id = await h.createProduct(db, storeId, 0);
    const res = await api('POST', '/inventory/receipts', { items: [line(id)], ...extra });
    assert.equal(res.status, 201);
    return { receipt: res.data, id, url: `/inventory/receipts/${res.data.id}` };
  };

  it('tạo phiếu nháp: có tổng tiền, chưa cộng kho', async () => {
    const { receipt, id } = await draft();
    assert.equal(receipt.status, 'draft');
    assert.equal(receipt.totalQuantity, 2);
    assert.equal(receipt.totalAmount, 200);
    assert.equal(await h.stockOf(db, storeId, id), 0);
  });

  it('từ chối dòng trùng, mặt hàng cửa hàng khác và mã phiếu trùng', async () => {
    const id = await h.createProduct(db, storeId, 0);
    const foreign = await h.createProduct(db, await h.createStore(db, 'Khác'), 0);
    const post = (body) => warehouse('POST', '/inventory/receipts', body);
    assert.equal((await post({ items: [line(id), line(id)] })).status, 400);
    assert.equal((await post({ items: [line(foreign)] })).status, 400);
    assert.equal((await post({ items: [] })).status, 400);
    assert.equal((await post({ code: 'PN-001', items: [line(id)] })).status, 201);
    assert.equal((await post({ code: 'PN-001', items: [line(id)] })).status, 409);
  });

  it('danh sách phiếu, chi tiết, tồn kho và mặt hàng chọn được', async () => {
    const { url, receipt, id } = await draft();
    const list = await manager('GET', '/inventory/receipts?status=draft&pageSize=100');
    assert.ok(list.data.some((r) => r.id === receipt.id));
    assert.equal((await manager('GET', url)).data.items.length, 1);
    assert.equal((await manager('GET', '/inventory/stock')).status, 200);
    const items = await warehouse('GET', '/inventory/items?type=accessory');
    assert.ok(items.data.length > 0);
    assert.equal((await manager('GET', '/inventory/receipts/999999')).status, 404);
    assert.ok(id);
  });

  it('người tạo sửa được, người khác không', async () => {
    const { url, id } = await draft();
    const body = { note: 'đã sửa', items: [line(id, 5)] };
    assert.equal((await other('PATCH', url, body)).status, 403);
    const res = await warehouse('PATCH', url, body);
    assert.equal(res.status, 200);
    assert.equal(res.data.totalQuantity, 5);
  });

  it('xóa phiếu nháp', async () => {
    const { url } = await draft();
    assert.equal((await other('DELETE', url)).status, 403);
    assert.equal((await warehouse('DELETE', url)).status, 200);
    assert.equal((await manager('GET', url)).status, 404);
  });

  it('xác nhận đồng thời chỉ cộng kho một lần, sau đó khóa phiếu', async () => {
    const { url, id } = await draft();
    const confirm = () => manager('POST', `${url}/confirm`);
    const results = await Promise.all([confirm(), confirm()]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await h.stockOf(db, storeId, id), 2);
    assert.equal((await manager('PATCH', url, { note: 'x' })).status, 409);
    assert.equal((await manager('DELETE', url)).status, 409);
  });

  it('phân quyền: nhân viên kho không xác nhận, nhân viên bán hàng không tạo phiếu', async () => {
    const { url, id } = await draft();
    assert.equal((await warehouse('POST', `${url}/confirm`)).status, 403);
    assert.equal((await staff('POST', '/inventory/receipts', { items: [line(id)] })).status, 403);
  });
});
