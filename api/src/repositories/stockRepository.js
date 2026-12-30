// Mọi thay đổi tồn kho đi qua đây. Người gọi phải ghi movement trong cùng transaction.

const columnOf = (itemType) => (itemType === 'variant' ? 'variant_id' : 'accessory_id');

// Trả về false nếu không đủ tồn
async function decreaseStock(db, storeId, { itemType, itemId, quantity }) {
  const { rowCount } = await db.query(
    `UPDATE stock_levels SET quantity = quantity - $1, updated_at = now()
     WHERE store_id = $2 AND ${columnOf(itemType)} = $3 AND quantity >= $1`,
    [quantity, storeId, itemId]);
  return rowCount === 1;
}

async function increaseStock(db, storeId, { itemType, itemId, quantity }) {
  const column = columnOf(itemType);
  await db.query(
    `INSERT INTO stock_levels (store_id, ${column}, quantity) VALUES ($1, $2, $3)
     ON CONFLICT (store_id, ${column}) WHERE ${column} IS NOT NULL
     DO UPDATE SET quantity = stock_levels.quantity + EXCLUDED.quantity, updated_at = now()`,
    [storeId, itemId, quantity]);
}

async function recordMovement(db, { storeId, itemType, itemId, delta, reason, refId }) {
  await db.query(
    `INSERT INTO stock_movements (store_id, ${columnOf(itemType)}, delta, reason, ref_id)
     VALUES ($1, $2, $3, $4, $5)`,
    [storeId, itemId, delta, reason, refId]);
}

async function recordReceiptMovements(db, storeId, receiptId) {
  await db.query(
    `INSERT INTO stock_movements (store_id, variant_id, accessory_id, delta, reason, ref_id)
     SELECT $1, variant_id, accessory_id, quantity, 'receipt', receipt_id
     FROM stock_receipt_items WHERE receipt_id = $2`,
    [storeId, receiptId]);
}

module.exports = { decreaseStock, increaseStock, recordMovement, recordReceiptMovements };
