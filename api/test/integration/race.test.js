const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { Client } = require('pg');
const h = require('./helpers');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('Race condition giữa các service', () => {
  let app; let db; let storeId; let manager; let staff;
  before(async () => {
    app = await h.startApp();
    ({ db } = app);
    storeId = await h.createStore(db);
    manager = await h.userWithRole(db, 'store_manager', storeId);
    staff = await h.userWithRole(db, 'sales_staff', storeId);
  });
  after(() => app?.stop());

  // Giữ một thay đổi chưa commit, gửi request chen vào, rồi mới commit.
  async function whileUncommitted(sql, params, request) {
    const admin = new Client({ connectionString: process.env.TEST_DATABASE_URL });
    await admin.connect();
    try {
      await admin.query('BEGIN');
      await admin.query(sql, params);
      const pending = request();
      await sleep(400);
      await admin.query('COMMIT');
      return await pending;
    } finally {
      await admin.end();
    }
  }

  const line = (accessoryId, quantity) => ({ accessoryId, quantity, unitCost: 100 });

  it('checkout không bán theo giá cũ khi giá đang được đổi', async () => {
    const id = await h.createProduct(db, storeId, 5);
    const cart = await h.fillCart(staff, id, 1);
    const res = await whileUncommitted('UPDATE accessories SET price = 900 WHERE id = $1', [id],
      () => staff('POST', '/sales/session/checkout', cart));
    assert.equal(res.status, 201);
    assert.equal(res.data.totalAmount, '900');
  });

  it('tạo phiếu khi mặt hàng đang bị xóa trả lỗi dữ liệu', async () => {
    const id = Number((await db.query(
      "INSERT INTO accessories(store_id,name,price) VALUES($1,'Sắp xóa',1) RETURNING id", [storeId])).rows[0].id);
    const res = await whileUncommitted('DELETE FROM accessories WHERE id = $1', [id],
      () => manager('POST', '/inventory/receipts', { items: [line(id, 1)] }));
    assert.equal(res.status, 400);
  });

  it('sửa phiếu đồng thời: mỗi phản hồi khớp dữ liệu của chính nó', async () => {
    const id = await h.createProduct(db, storeId, 0);
    const { data } = await manager('POST', '/inventory/receipts', { items: [line(id, 1)] });
    for (let round = 0; round < 10; round += 1) {
      const sent = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => n + round * 10);
      const results = await Promise.all(sent.map((n) => manager('PATCH', `/inventory/receipts/${data.id}`,
        { note: String(n), items: [line(id, n)] })));
      results.forEach((r, i) => {
        assert.equal(r.status, 200);
        assert.equal(r.data.note, String(sent[i]));
        assert.equal(r.data.totalQuantity, sent[i]);
      });
    }
  });

  it('sửa và xác nhận cùng lúc: tồn kho khớp phiếu đã xác nhận', async () => {
    for (let i = 0; i < 10; i += 1) {
      const id = await h.createProduct(db, storeId, 0);
      const { data } = await manager('POST', '/inventory/receipts', { items: [line(id, 1)] });
      const url = `/inventory/receipts/${data.id}`;
      await Promise.all([manager('PATCH', url, { items: [line(id, 7)] }), manager('POST', `${url}/confirm`)]);
      const after = (await manager('GET', url)).data;
      assert.equal(after.status, 'confirmed');
      assert.equal(await h.stockOf(db, storeId, id), after.totalQuantity);
    }
  });
});
