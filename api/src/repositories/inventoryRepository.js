const pool = require('../db');

const ITEM_NAME = `CASE
  WHEN i.variant_id IS NOT NULL THEN p.name || ' - ' || v.name
  ELSE a.name
END`;

const likeOf = (value) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

async function findCatalogVariants(ids, storeIds, db = pool) {
  if (!ids.length) return [];
  const { rows } = await db.query(
    `SELECT v.id
       FROM plant_variants v
       JOIN plants p ON p.id = v.plant_id
      WHERE v.id = ANY($1::bigint[])
        AND p.store_id = ANY($2::bigint[])
      FOR SHARE OF v, p`,
    [ids, storeIds]
  );
  return rows.map((row) => row.id);
}

async function findCatalogAccessories(ids, storeIds, db = pool) {
  if (!ids.length) return [];
  const { rows } = await db.query(
    `SELECT id
       FROM accessories
      WHERE id = ANY($1::bigint[])
        AND store_id = ANY($2::bigint[])
      FOR SHARE`,
    [ids, storeIds]
  );
  return rows.map((row) => row.id);
}

async function listSelectableItems(storeIds, { q, type }) {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT 'variant' AS item_type, v.id AS item_id,
              p.name || ' - ' || v.name AS name, v.sku,
              NULL::text AS unit, v.price
         FROM plant_variants v
         JOIN plants p ON p.id = v.plant_id
        WHERE p.store_id = ANY($1::bigint[])
       UNION ALL
       SELECT 'accessory', a.id, a.name, NULL, a.unit, a.price
         FROM accessories a
        WHERE a.store_id = ANY($1::bigint[])
     ) items
     WHERE ($2::text IS NULL OR items.name ILIKE $2 OR items.sku ILIKE $2)
       AND ($3::text IS NULL OR items.item_type = $3)
     ORDER BY items.name
     LIMIT 30`,
    [storeIds, q ? likeOf(q) : null, type ?? null]
  );
  return rows;
}

async function listStock(storeId, { page, pageSize, q, type }) {
  const base = `SELECT sl.id,
                       CASE WHEN sl.variant_id IS NOT NULL THEN 'variant' ELSE 'accessory' END AS item_type,
                       COALESCE(sl.variant_id, sl.accessory_id) AS item_id,
                       CASE WHEN sl.variant_id IS NOT NULL THEN p.name || ' - ' || v.name ELSE a.name END AS name,
                       v.sku, a.unit, sl.quantity, sl.updated_at
                  FROM stock_levels sl
                  LEFT JOIN plant_variants v ON v.id = sl.variant_id
                  LEFT JOIN plants p ON p.id = v.plant_id
                  LEFT JOIN accessories a ON a.id = sl.accessory_id
                 WHERE sl.store_id = $1`;
  const filter = `WHERE ($2::text IS NULL OR s.name ILIKE $2 OR s.sku ILIKE $2)
                   AND ($3::text IS NULL OR s.item_type = $3)`;
  const args = [storeId, q ? likeOf(q) : null, type ?? null];
  const countResult = await pool.query(
    `SELECT count(*)::int AS n FROM (${base}) s ${filter}`,
    args
  );
  const { rows } = await pool.query(
    `SELECT * FROM (${base}) s ${filter}
     ORDER BY s.name LIMIT $4 OFFSET $5`,
    [...args, pageSize, (page - 1) * pageSize]
  );
  return { rows, total: countResult.rows[0].n };
}

async function listReceipts(storeId, { page, pageSize, q, status }) {
  const conditions = ['r.store_id = $1'];
  const params = [storeId];

  if (status) {
    params.push(status);
    conditions.push(`r.status = $${params.length}`);
  }
  if (q) {
    params.push(likeOf(q));
    conditions.push(`(r.code ILIKE $${params.length} OR r.supplier ILIKE $${params.length})`);
  }

  const where = conditions.join(' AND ');
  const countResult = await pool.query(
    `SELECT count(*)::int AS n FROM stock_receipts r WHERE ${where}`,
    params
  );

  const dataParams = [...params, pageSize, (page - 1) * pageSize];
  const { rows } = await pool.query(
    `SELECT r.id, r.code, r.supplier, r.status, r.created_at, r.confirmed_at,
            cu.full_name AS created_by_name,
            (SELECT count(*)::int FROM stock_receipt_items i WHERE i.receipt_id = r.id) AS item_count,
            (SELECT COALESCE(sum(i.quantity), 0)::bigint FROM stock_receipt_items i WHERE i.receipt_id = r.id) AS total_quantity,
            (SELECT COALESCE(sum(i.quantity * i.unit_cost), 0)::bigint FROM stock_receipt_items i WHERE i.receipt_id = r.id) AS total_amount
       FROM stock_receipts r
       LEFT JOIN accounts cu ON cu.id = r.created_by
      WHERE ${where}
      ORDER BY r.id DESC
      LIMIT $${dataParams.length - 1} OFFSET $${dataParams.length}`,
    dataParams
  );

  return { rows, total: countResult.rows[0].n };
}

async function findReceipt(id, storeId, db = pool, lock = false) {
  const { rows } = await db.query(
    `SELECT r.*, cu.full_name AS created_by_name, ku.full_name AS confirmed_by_name
       FROM stock_receipts r
       LEFT JOIN accounts cu ON cu.id = r.created_by
       LEFT JOIN accounts ku ON ku.id = r.confirmed_by
      WHERE r.id = $1 AND r.store_id = $2
      ${lock === 'share' ? 'FOR SHARE OF r' : lock ? 'FOR UPDATE OF r' : ''}`,
    [id, storeId]
  );
  return rows[0] || null;
}

async function findReceiptItems(receiptId, db = pool) {
  const { rows } = await db.query(
    `SELECT i.id, i.variant_id, i.accessory_id, i.quantity, i.unit_cost,
            ${ITEM_NAME} AS name, v.sku, a.unit
       FROM stock_receipt_items i
       LEFT JOIN plant_variants v ON v.id = i.variant_id
       LEFT JOIN plants p ON p.id = v.plant_id
       LEFT JOIN accessories a ON a.id = i.accessory_id
      WHERE i.receipt_id = $1
      ORDER BY i.id`,
    [receiptId]
  );
  return rows;
}

async function createReceipt(db, { storeId, code, supplier, note, accountId }) {
  const { rows } = await db.query(
    `INSERT INTO stock_receipts (store_id, code, supplier, note, created_by)
     VALUES (
       $1,
       COALESCE($2::text, 'PN-' || to_char(now(), 'YYMMDD') || '-' || lpad(nextval('stock_receipt_seq')::text, 4, '0')),
       $3, $4, $5
     )
     RETURNING id`,
    [storeId, code ?? null, supplier ?? null, note ?? null, accountId]
  );
  return rows[0].id;
}

async function insertReceiptItems(db, receiptId, items) {
  await db.query(
    `INSERT INTO stock_receipt_items (receipt_id, variant_id, accessory_id, quantity, unit_cost)
     SELECT $1, variant_id, accessory_id, quantity, unit_cost
       FROM unnest($2::bigint[], $3::bigint[], $4::int[], $5::bigint[])
         AS item_rows(variant_id, accessory_id, quantity, unit_cost)`,
    [
      receiptId,
      items.map((item) => item.variantId ?? null),
      items.map((item) => item.accessoryId ?? null),
      items.map((item) => item.quantity),
      items.map((item) => item.unitCost ?? 0),
    ]
  );
}

async function updateReceiptDetails(db, receiptId, { supplier, note }) {
  await db.query(
    `UPDATE stock_receipts
        SET supplier = CASE WHEN $1::boolean THEN $2 ELSE supplier END,
            note = CASE WHEN $3::boolean THEN $4 ELSE note END
      WHERE id = $5`,
    [supplier !== undefined, supplier ?? null, note !== undefined, note ?? null, receiptId]
  );
}

async function deleteReceiptItems(db, receiptId) {
  await db.query('DELETE FROM stock_receipt_items WHERE receipt_id = $1', [receiptId]);
}

async function deleteReceipt(db, receiptId) {
  await db.query('DELETE FROM stock_receipts WHERE id = $1', [receiptId]);
}

async function countReceiptItems(db, receiptId) {
  const { rows } = await db.query(
    'SELECT count(*)::int AS n FROM stock_receipt_items WHERE receipt_id = $1',
    [receiptId]
  );
  return rows[0].n;
}

async function increaseVariantStock(db, storeId, receiptId) {
  await db.query(
    `INSERT INTO stock_levels (store_id, variant_id, quantity)
     SELECT $1, variant_id, quantity
       FROM stock_receipt_items
      WHERE receipt_id = $2 AND variant_id IS NOT NULL
      ORDER BY variant_id
     ON CONFLICT (store_id, variant_id) WHERE variant_id IS NOT NULL
     DO UPDATE SET quantity = stock_levels.quantity + EXCLUDED.quantity,
                   updated_at = now()`,
    [storeId, receiptId]
  );
}

async function increaseAccessoryStock(db, storeId, receiptId) {
  await db.query(
    `INSERT INTO stock_levels (store_id, accessory_id, quantity)
     SELECT $1, accessory_id, quantity
       FROM stock_receipt_items
      WHERE receipt_id = $2 AND accessory_id IS NOT NULL
      ORDER BY accessory_id
     ON CONFLICT (store_id, accessory_id) WHERE accessory_id IS NOT NULL
     DO UPDATE SET quantity = stock_levels.quantity + EXCLUDED.quantity,
                   updated_at = now()`,
    [storeId, receiptId]
  );
}

async function markReceiptConfirmed(db, receiptId, accountId) {
  await db.query(
    `UPDATE stock_receipts
        SET status = 'confirmed', confirmed_by = $1, confirmed_at = now()
      WHERE id = $2`,
    [accountId, receiptId]
  );
}

module.exports = {
  findCatalogVariants,
  findCatalogAccessories,
  listSelectableItems,
  listStock,
  listReceipts,
  findReceipt,
  findReceiptItems,
  createReceipt,
  insertReceiptItems,
  updateReceiptDetails,
  deleteReceiptItems,
  deleteReceipt,
  countReceiptItems,
  increaseVariantStock,
  increaseAccessoryStock,
  markReceiptConfirmed,
};
