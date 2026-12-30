// Mọi thay đổi tồn kho đi qua đây. Xử lý theo lô: items là [{ itemType, itemId, quantity }]
// Người gọi phải ghi movement trong cùng transaction.

const ITEMS = `jsonb_to_recordset($2::jsonb) AS i("itemType" text, "itemId" bigint, quantity int)`;
const SAME_ITEM = `((i."itemType" = 'variant' AND s.variant_id = i."itemId")
  OR (i."itemType" = 'accessory' AND s.accessory_id = i."itemId"))`;

// Khóa theo một thứ tự cố định (variant trước, rồi accessory) để tránh deadlock
async function lockStock(db, storeId, items) {
  await db.query(
    `SELECT s.id FROM stock_levels s JOIN ${ITEMS} ON ${SAME_ITEM}
     WHERE s.store_id = $1
     ORDER BY (s.variant_id IS NULL), s.variant_id, s.accessory_id
     FOR UPDATE OF s`,
    [storeId, JSON.stringify(items)]);
}

// Trả về false nếu có mặt hàng không đủ tồn, người gọi phải rollback
async function decreaseStock(db, storeId, items) {
  await lockStock(db, storeId, items);
  const { rowCount } = await db.query(
    `UPDATE stock_levels s SET quantity = s.quantity - i.quantity, updated_at = now()
     FROM ${ITEMS}
     WHERE s.store_id = $1 AND ${SAME_ITEM} AND s.quantity >= i.quantity`,
    [storeId, JSON.stringify(items)]);
  return rowCount === items.length;
}

async function increaseStock(db, storeId, items) {
  for (const [itemType, column] of [['variant', 'variant_id'], ['accessory', 'accessory_id']]) {
    // Chỉ lặp đúng 2 lần (2 loại hàng), phải chạy tuần tự để giữ thứ tự khóa
    await db.query(
      `INSERT INTO stock_levels (store_id, ${column}, quantity)
       SELECT $1, i."itemId", i.quantity FROM ${ITEMS}
       WHERE i."itemType" = $3 AND i.quantity > 0
       ORDER BY i."itemId"
       ON CONFLICT (store_id, ${column}) WHERE ${column} IS NOT NULL
       DO UPDATE SET quantity = stock_levels.quantity + EXCLUDED.quantity, updated_at = now()`,
      [storeId, JSON.stringify(items), itemType]);
  }
}

// direction: 1 là nhập vào, -1 là xuất ra
async function recordMovements(db, { storeId, items, direction, reason, refId }) {
  await db.query(
    `INSERT INTO stock_movements (store_id, variant_id, accessory_id, delta, reason, ref_id)
     SELECT $1,
            CASE WHEN i."itemType" = 'variant' THEN i."itemId" END,
            CASE WHEN i."itemType" = 'accessory' THEN i."itemId" END,
            i.quantity * $3::int, $4, $5
     FROM ${ITEMS}
     WHERE i.quantity > 0`,
    [storeId, JSON.stringify(items), direction, reason, refId]);
}

async function recordReceiptMovements(db, storeId, receiptId) {
  await db.query(
    `INSERT INTO stock_movements (store_id, variant_id, accessory_id, delta, reason, ref_id)
     SELECT $1, variant_id, accessory_id, quantity, 'receipt', receipt_id
     FROM stock_receipt_items WHERE receipt_id = $2`,
    [storeId, receiptId]);
}

module.exports = { decreaseStock, increaseStock, recordMovements, recordReceiptMovements };
