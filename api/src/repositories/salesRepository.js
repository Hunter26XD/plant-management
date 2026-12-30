const pool = require('../db');

const likeOf = (value) => `%${value.replace(/[\\%_]/g, '\\$&')}%`;

async function listItems(storeIds, storeId, q) {
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT 'variant'::text AS item_type, v.id AS item_id,
              p.name || ' - ' || v.name AS name, v.sku, NULL::text AS unit,
              v.price, COALESCE(sl.quantity, 0)::bigint AS stock
         FROM plant_variants v
         JOIN plants p ON p.id = v.plant_id
         LEFT JOIN stock_levels sl ON sl.variant_id = v.id AND sl.store_id = $2
        WHERE p.store_id = ANY($1::bigint[]) AND v.active = true AND p.active = true
       UNION ALL
       SELECT 'accessory'::text, a.id, a.name, NULL::text, a.unit,
              a.price, COALESCE(sl.quantity, 0)::bigint
         FROM accessories a
         LEFT JOIN stock_levels sl ON sl.accessory_id = a.id AND sl.store_id = $2
        WHERE a.store_id = ANY($1::bigint[]) AND a.active = true
     ) items
     WHERE ($3::text IS NULL OR items.name ILIKE $3 OR items.sku ILIKE $3)
     ORDER BY items.name
     LIMIT 100`,
    [storeIds, storeId, q ? likeOf(q) : null]
  );
  return rows;
}

async function findItem(db, storeIds, storeId, itemType, itemId, lock = false) {
  const query = itemType === 'variant'
    ? `SELECT v.id, p.name || ' - ' || v.name AS name, v.sku, v.price
         FROM plant_variants v
         JOIN plants p ON p.id = v.plant_id
        WHERE v.id = $2 AND p.store_id = ANY($1::bigint[])
          AND v.active = true AND p.active = true
        ${lock ? 'FOR SHARE OF v, p' : ''}`
    : `SELECT a.id, a.name, NULL::text AS sku, a.price
         FROM accessories a
        WHERE a.id = $2 AND a.store_id = ANY($1::bigint[]) AND a.active = true
        ${lock ? 'FOR SHARE OF a' : ''}`;
  const { rows } = await db.query(query, [storeIds, itemId]);
  if (!rows[0]) return null;

  const column = itemType === 'variant' ? 'variant_id' : 'accessory_id';
  // Khóa riêng dòng tồn kho. Không dùng FOR UPDATE trên LEFT JOIN vì PostgreSQL
  // không cho khóa phía nullable của outer join.
  const stockResult = await db.query(
    `SELECT id, quantity FROM stock_levels
      WHERE store_id = $1 AND ${column} = $2 ${lock ? 'FOR UPDATE' : ''}`,
    [storeId, itemId]
  );
  return { ...rows[0], stock: stockResult.rows[0]?.quantity ?? '0', stock_id: stockResult.rows[0]?.id ?? null };
}

async function lockRequest(db, storeId, key) {
  await db.query('SELECT pg_advisory_xact_lock(hashtextextended($1, 0))', [`${storeId}:${key}`]);
}

async function findOrderByKey(db, storeId, key) {
  const { rows } = await db.query(
    `SELECT id, code, status, payment_method, total_amount, paid_at, created_at
       FROM sales_orders WHERE store_id = $1 AND idempotency_key = $2`, [storeId, key]);
  return rows[0] || null;
}

async function listOrders(storeId) {
  const { rows } = await pool.query(
    `SELECT id, code, status, payment_method, total_amount, created_at
       FROM sales_orders WHERE store_id = $1 ORDER BY id DESC LIMIT 20`, [storeId]);
  return rows;
}

async function createOrder(db, { storeId, idempotencyKey, paymentMethod, totalAmount, accountId }) {
  const { rows } = await db.query(
    `INSERT INTO sales_orders (store_id, code, idempotency_key, payment_method, total_amount, created_by)
     VALUES ($1, 'POS-' || to_char(now(), 'YYMMDD') || '-' || lpad(nextval('sales_order_seq')::text, 5, '0'), $2, $3, $4, $5)
     RETURNING id, code, status, payment_method, total_amount, paid_at, created_at`,
    [storeId, idempotencyKey, paymentMethod, totalAmount, accountId]
  );
  return rows[0];
}

async function insertOrderItems(db, orderId, items) {
  await db.query(
    `INSERT INTO sales_order_items
       (order_id, item_type, item_id, item_name, sku, quantity, unit_price, line_total)
     SELECT $1, i."itemType", i."itemId", i.name, i.sku, i.quantity, i."unitPrice", i."lineTotal"
     FROM jsonb_to_recordset($2::jsonb) AS i("itemType" text, "itemId" bigint, name text, sku text,
       quantity int, "unitPrice" bigint, "lineTotal" bigint)`,
    [orderId, JSON.stringify(items)]);
}

async function findOrderForUpdate(db, orderId, storeId) {
  const { rows } = await db.query(
    `SELECT * FROM sales_orders WHERE id = $1 AND store_id = $2 FOR UPDATE`,
    [orderId, storeId]
  );
  return rows[0] || null;
}

async function getOrderItems(db, orderId) {
  const { rows } = await db.query(
    `SELECT item_type, item_id, item_name, sku, quantity, unit_price, line_total
       FROM sales_order_items WHERE order_id = $1 ORDER BY id`, [orderId]
  );
  return rows;
}

async function markCancelled(db, orderId, accountId) {
  await db.query(
    `UPDATE sales_orders SET status = 'cancelled', cancelled_by = $1, cancelled_at = now()
      WHERE id = $2`, [accountId, orderId]
  );
}

module.exports = { lockRequest, findOrderByKey, listOrders, listItems, findItem, createOrder, insertOrderItems,
  findOrderForUpdate, getOrderItems, markCancelled };
