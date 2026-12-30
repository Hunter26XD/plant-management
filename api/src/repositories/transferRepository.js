const LINE_COLUMNS = `id, quantity,
  CASE WHEN variant_id IS NOT NULL THEN 'variant' ELSE 'accessory' END AS "itemType",
  COALESCE(variant_id, accessory_id) AS "itemId"`;

async function findStore(db, id) {
  const { rows } = await db.query('SELECT id, parent_id, status FROM stores WHERE id = $1', [id]);
  return rows[0];
}

async function itemExists(db, storeIds, { itemType, itemId }) {
  const sql = itemType === 'variant'
    ? `SELECT 1 FROM plant_variants v JOIN plants p ON p.id = v.plant_id
       WHERE v.id = $1 AND p.store_id = ANY($2::bigint[])`
    : 'SELECT 1 FROM accessories WHERE id = $1 AND store_id = ANY($2::bigint[])';
  const { rowCount } = await db.query(sql, [itemId, storeIds]);
  return rowCount > 0;
}

async function insertTransfer(db, { fromStoreId, toStoreId, accountId }) {
  const { rows } = await db.query(
    `INSERT INTO transfers (from_store_id, to_store_id, created_by)
     VALUES ($1, $2, $3) RETURNING id, status`,
    [fromStoreId, toStoreId, accountId]);
  return rows[0];
}

async function insertLine(db, transferId, { itemType, itemId, quantity }) {
  const column = itemType === 'variant' ? 'variant_id' : 'accessory_id';
  await db.query(
    `INSERT INTO transfer_lines (transfer_id, ${column}, quantity) VALUES ($1, $2, $3)`,
    [transferId, itemId, quantity]);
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

async function setReceivedQuantity(db, lineId, quantity) {
  await db.query('UPDATE transfer_lines SET received_quantity = $2 WHERE id = $1', [lineId, quantity]);
}

async function insertDiscrepancy(db, transferId, { lineId, sent, received, reason }) {
  await db.query(
    `INSERT INTO transfer_discrepancies (transfer_id, line_id, sent_quantity, received_quantity, reason)
     VALUES ($1, $2, $3, $4, $5)`,
    [transferId, lineId, sent, received, reason]);
}

async function markReceived(db, id, status, accountId) {
  await db.query(
    'UPDATE transfers SET status = $2, received_by = $3, received_at = now() WHERE id = $1',
    [id, status, accountId]);
}

module.exports = {
  findStore, itemExists, insertTransfer, insertLine, lockTransfer, listLines,
  markDispatched, setReceivedQuantity, insertDiscrepancy, markReceived,
};
