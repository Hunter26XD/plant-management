const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');
const h = require('./helpers');

const INVARIANT_SQL = readFileSync(path.join(__dirname, '../../../db/check_transfer_invariant.sql'), 'utf8');

describe('Điều chuyển giữa hai chi nhánh', () => {
  let app; let db; let fromStore; let toStore; let sender; let receiver;

  before(async () => {
    app = await h.startApp();
    ({ db } = app);
    fromStore = await h.createStore(db, 'Cửa hàng chính');
    toStore = Number((await db.query(
      "INSERT INTO stores(name, parent_id) VALUES ('Chi nhánh 2', $1) RETURNING id", [fromStore])).rows[0].id);
    sender = await h.userWithRole(db, 'store_manager', fromStore);
    receiver = await h.userWithRole(db, 'store_manager', toStore);
  });
  after(() => app?.stop());

  async function createDraft(stockQuantity, sendQuantity) {
    const itemId = await h.createProduct(db, fromStore, stockQuantity);
    const { data } = await sender('POST', '/transfers', {
      toStoreId: Number(toStore),
      lines: [{ itemType: 'accessory', itemId, quantity: sendQuantity }],
    });
    return { itemId, id: data.id, lineId: data.lines[0].id };
  }

  async function assertInvariant() {
    const { rows } = await db.query(INVARIANT_SQL);
    console.log(`Invariant tồn = tổng stock_movements: ${rows.length} dòng lệch`);
    assert.deepEqual(rows, []);
  }

  it('dispatch 2 lần song song: tồn chỉ bị trừ một lần', async () => {
    const { itemId, id } = await createDraft(10, 3);

    const results = await Promise.all([
      sender('POST', `/transfers/${id}/dispatch`),
      sender('POST', `/transfers/${id}/dispatch`),
    ]);

    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await h.stockOf(db, fromStore, itemId), 7);
    const { rows } = await db.query(
      "SELECT delta FROM stock_movements WHERE reason = 'transfer_out' AND ref_id = $1", [id]);
    assert.equal(rows.length, 1);
    await assertInvariant();
  });

  it('nhận thiếu: cộng theo số thực nhận và ghi sai lệch', async () => {
    const { itemId, id, lineId } = await createDraft(10, 5);
    await sender('POST', `/transfers/${id}/dispatch`);

    const res = await receiver('POST', `/transfers/${id}/receive`, {
      lines: [{ lineId, receivedQuantity: 4, reason: 'Vỡ 1 chậu' }],
    });

    assert.equal(res.data.status, 'RECEIVED_WITH_DISCREPANCY');
    assert.equal(await h.stockOf(db, toStore, itemId), 4);
    const { rows } = await db.query('SELECT * FROM transfer_discrepancies WHERE transfer_id = $1', [id]);
    assert.equal(rows.length, 1);
    await assertInvariant();
  });
});
