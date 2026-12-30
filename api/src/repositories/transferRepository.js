const LINE_COLUMNS = `id, quantity,
  CASE WHEN variant_id IS NOT NULL THEN 'variant' ELSE 'accessory' END AS "itemType",
  COALESCE(variant_id, accessory_id) AS "itemId"`;

async function findStore(db, id) {
  const { rows } = await db.query('SELECT id, parent_id, status FROM stores WHERE id = $1', [id]);
  return rows[0];
}

// Đếm số mặt hàng trong danh sách thuộc danh mục của các cửa hàng storeIds
async function countUsableItems(db, storeIds, items) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS total
     FROM jsonb_to_recordset($2::jsonb) AS i("itemType" text, "itemId" bigint)
     WHERE (i."itemType" = 'variant' AND EXISTS (
              SELECT 1 FROM plant_variants v JOIN plants p ON p.id = v.plant_id
              WHERE v.id = i."itemId" AND p.store_id = ANY($1::bigint[])))
        OR (i."itemType" = 'accessory' AND EXISTS (
              SELECT 1 FROM accessories a
              WHERE a.id = i."itemId" AND a.store_id = ANY($1::bigint[])))`,
    [storeIds, JSON.stringify(items)]);
  return rows[0].total;
}

async function insertTransfer(db, { fromStoreId, toStoreId, accountId }) {
  const { rows } = await db.query(
    `INSERT INTO transfers (from_store_id, to_store_id, created_by)
     VALUES ($1, $2, $3) RETURNING id, status`,
    [fromStoreId, toStoreId, accountId]);
  return rows[0];
}

async function insertLines(db, transferId, lines) {
  await db.query(
    `INSERT INTO transfer_lines (transfer_id, variant_id, accessory_id, quantity)
     SELECT $1,
            CASE WHEN i."itemType" = 'variant' THEN i."itemId" END,
            CASE WHEN i."itemType" = 'accessory' THEN i."itemId" END,
            i.quantity
     FROM jsonb_to_recordset($2::jsonb) AS i("itemType" text, "itemId" bigint, quantity int)`,
    [transferId, JSON.stringify(lines)]);
}

// FOR UPDATE: request thứ hai phải chờ, rồi đọc được trạng thái mới
async function lockTransfer(db, id) {
  const { rows } = await db.query('SELECT * FROM transfers WHERE id = $1 FOR UPDATE', [id]);
  return rows[0];
}

async function listLines(db, transferId) {
  const { rows } = await db.query(
    `SELECT ${LINE_COLUMNS} FROM transfer_lines WHERE transfer_id = $1 ORDER BY id`,
    [transferId]);
  return rows.map((row) => ({ ...row, id: Number(row.id), itemId: Number(row.itemId) }));
}

async function markDispatched(db, id, accountId) {
  await db.query(
    `UPDATE transfers SET status = 'IN_TRANSIT', dispatched_by = $2, dispatched_at = now()
     WHERE id = $1`,
    [id, accountId]);
}

async function setReceivedQuantities(db, lines) {
  await db.query(
    `UPDATE transfer_lines t SET received_quantity = i."receivedQuantity"
     FROM jsonb_to_recordset($1::jsonb) AS i(id bigint, "receivedQuantity" int)
     WHERE t.id = i.id`,
    [JSON.stringify(lines)]);
}

async function insertDiscrepancies(db, transferId, lines) {
  await db.query(
    `INSERT INTO transfer_discrepancies (transfer_id, line_id, sent_quantity, received_quantity, reason)
     SELECT $1, i.id, i.quantity, i."receivedQuantity", i.reason
     FROM jsonb_to_recordset($2::jsonb)
       AS i(id bigint, quantity int, "receivedQuantity" int, reason text)`,
    [transferId, JSON.stringify(lines)]);
}

async function markReceived(db, id, status, accountId) {
  await db.query(
    'UPDATE transfers SET status = $2, received_by = $3, received_at = now() WHERE id = $1',
    [id, status, accountId]);
}

module.exports = {
  findStore, countUsableItems, insertTransfer, insertLines, lockTransfer, listLines,
  markDispatched, setReceivedQuantities, insertDiscrepancies, markReceived,
};
