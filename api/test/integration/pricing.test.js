const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const h = require('./helpers');

describe('Pricing', () => {
  let app; let api;
  before(async () => {
    app = await h.startApp();
    api = await h.userWithRole(app.db, 'platform_admin', null);
  });
  after(() => app.stop());

  it('nhân viên bán hàng báo giá được nhưng không tạo được rule', async () => {
    const storeId = await h.createStore(app.db, 'Cửa hàng 2');
    const staff = await h.userWithRole(app.db, 'sales_staff', storeId);
    const quote = await staff('POST', '/pricing/quote', { unitPrice: 25000, qty: 30, customerType: 'WHOLESALE', category: 'Khác' });
    assert.equal(quote.status, 200);
    assert.equal(quote.data.total, 729000);
    const denied = await staff('POST', '/pricing-rules', { type: 'VAT', priority: 90, params: { percent: 10 } });
    assert.equal(denied.status, 403);
  });

  it('tạo bản mới thì đóng bản cũ, params sai bị từ chối', async () => {
    const bad = await api('POST', '/pricing-rules', { type: 'VAT', priority: 90, params: { percent: 500 } });
    assert.equal(bad.status, 400);
    const ok = await api('POST', '/pricing-rules', { type: 'VAT', priority: 90, params: { percent: 10 } });
    assert.equal(ok.status, 201);
    const { rows } = await app.db.query("SELECT params, effective_to FROM pricing_rules WHERE type='VAT' ORDER BY id");
    assert.equal(rows.length, 2);
    assert.ok(rows[0].effective_to);
    assert.equal(rows[0].params.percent, 8);
    assert.equal(rows[1].effective_to, null);
  });
});
