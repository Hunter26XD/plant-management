// Nhập kho chi nhánh: phiếu nhập (nháp -> đã nhập kho) và tồn kho theo cửa hàng hoặc chi nhánh.
//
// Phân quyền (xem docs): tất cả endpoint đi qua inStore(...), tức là quyền được tính trong cửa hàng
// đang làm việc (header X-Store-Id) và chi nhánh kế thừa vai trò của cửa hàng chính.
//   inventory:read     xem phiếu, tồn kho
//   inventory:import   tạo phiếu nháp; sửa, xóa phiếu nháp CỦA MÌNH
//   inventory:confirm  xác nhận phiếu (cộng tồn kho); sửa, xóa phiếu nháp của bất kỳ ai
const router = require('express').Router();
const pool = require('../db');
const { HttpError } = require('../errors');
const { route } = require('../route');
const { parse } = require('../schemas');
const { camelize } = require('../lib');
const { authenticate, inStore } = require('../middleware');
const { idNumber, pageNumber } = require('../ids');
const { optText, money, z } = require('../crud');

router.use(authenticate);

// ---------- Schema kiểm tra dữ liệu ----------
const itemId = z.preprocess((v) => (v === '' || v === undefined ? null : v), idNumber('Mã mặt hàng không hợp lệ').nullable());
const lineSchema = z
  .object({
    variantId: itemId,
    accessoryId: itemId,
    quantity: z.coerce
      .number({ invalid_type_error: 'Số lượng không hợp lệ' })
      .int('Số lượng phải là số nguyên').min(1, 'Số lượng tối thiểu là 1').max(1e6, 'Số lượng quá lớn'),
    unitCost: money('Giá nhập'),
  })
  .refine((l) => (l.variantId != null) !== (l.accessoryId != null), {
    message: 'Chọn đúng một mục: cây (biến thể) hoặc phụ kiện',
    path: ['variantId'],
  });
const itemsSchema = z
  .array(lineSchema, { required_error: 'Cần ít nhất một mặt hàng', invalid_type_error: 'Danh sách hàng không hợp lệ' })
  .min(1, 'Cần ít nhất một mặt hàng')
  .max(200, 'Tối đa 200 dòng');
const createSchema = z.object({
  code: z.preprocess((v) => (v === '' ? undefined : v),
    z.string().trim().regex(/^[A-Za-z0-9_-]{3,30}$/, 'Mã phiếu gồm 3 đến 30 ký tự: chữ, số, gạch ngang, gạch dưới').optional()),
  supplier: optText('Nhà cung cấp', 150),
  note: optText('Ghi chú', 500),
  items: itemsSchema,
});
const updateSchema = createSchema.omit({ code: true }).partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'Cần ít nhất một trường để cập nhật' });
const listQuery = z.object({
  page: pageNumber,
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'confirmed']).optional(),
  type: z.enum(['variant', 'accessory']).optional(),
});

const NOT_FOUND = 'Không tìm thấy phiếu nhập';
const byId = (handler) => route([':id'], handler, { notFound: NOT_FOUND });
const likeOf = (q) => `%${q.replace(/[\\%_]/g, '\\$&')}%`;

// Hàng nhập được lấy từ danh mục của chính cửa hàng và của cửa hàng chính (nếu đây là chi nhánh)
const catalogStores = (store) => [store.id, store.parent_id].filter(Boolean);

// ---------- Hàm dùng chung ----------
async function validateItems(items, store) {
  const errors = {};
  const seen = new Set();
  items.forEach((l, i) => {
    const key = l.variantId != null ? `v${l.variantId}` : `a${l.accessoryId}`;
    if (seen.has(key)) errors[`items.${i}.${l.variantId != null ? 'variantId' : 'accessoryId'}`] = 'Mặt hàng bị lặp trong phiếu';
    seen.add(key);
  });

  const stores = catalogStores(store);
  const variantIds = [...new Set(items.filter((l) => l.variantId != null).map((l) => l.variantId))];
  const accessoryIds = [...new Set(items.filter((l) => l.accessoryId != null).map((l) => l.accessoryId))];
  const okVariants = variantIds.length
    ? new Set((await pool.query(
      `SELECT v.id FROM plant_variants v JOIN plants p ON p.id = v.plant_id
        WHERE v.id = ANY($1::bigint[]) AND p.store_id = ANY($2::bigint[])`, [variantIds, stores])).rows.map((r) => r.id))
    : new Set();
  const okAccessories = accessoryIds.length
    ? new Set((await pool.query(
      'SELECT id FROM accessories WHERE id = ANY($1::bigint[]) AND store_id = ANY($2::bigint[])', [accessoryIds, stores])).rows.map((r) => r.id))
    : new Set();
  items.forEach((l, i) => {
    if (l.variantId != null && !okVariants.has(l.variantId)) errors[`items.${i}.variantId`] = 'Không thuộc danh mục của cửa hàng này';
    if (l.accessoryId != null && !okAccessories.has(l.accessoryId)) errors[`items.${i}.accessoryId`] = 'Không thuộc danh mục của cửa hàng này';
  });
  if (Object.keys(errors).length) throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', errors);
}

const insertItems = (db, receiptId, items) =>
  db.query(
    `INSERT INTO stock_receipt_items (receipt_id, variant_id, accessory_id, quantity, unit_cost)
     SELECT $1, v, a, q, c FROM unnest($2::bigint[], $3::bigint[], $4::int[], $5::bigint[]) AS t(v, a, q, c)`,
    [receiptId, items.map((l) => l.variantId ?? null), items.map((l) => l.accessoryId ?? null),
      items.map((l) => l.quantity), items.map((l) => l.unitCost ?? 0)]);

async function findReceipt(id, storeId, db = pool, lock = false) {
  const { rows } = await db.query(
    `SELECT r.*, cu.full_name AS created_by_name, ku.full_name AS confirmed_by_name
       FROM stock_receipts r
       LEFT JOIN accounts cu ON cu.id = r.created_by
       LEFT JOIN accounts ku ON ku.id = r.confirmed_by
      WHERE r.id = $1 AND r.store_id = $2 ${lock ? 'FOR UPDATE OF r' : ''}`, [id, storeId]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', NOT_FOUND);
  return rows[0];
}

const ITEM_NAME = `CASE WHEN i.variant_id IS NOT NULL THEN p.name || ' - ' || v.name ELSE a.name END`;

async function receiptDto(row, db = pool) {
  const { rows } = await db.query(
    `SELECT i.id, i.variant_id, i.accessory_id, i.quantity, i.unit_cost, ${ITEM_NAME} AS name, v.sku, a.unit
       FROM stock_receipt_items i
       LEFT JOIN plant_variants v ON v.id = i.variant_id
       LEFT JOIN plants p ON p.id = v.plant_id
       LEFT JOIN accessories a ON a.id = i.accessory_id
      WHERE i.receipt_id = $1 ORDER BY i.id`, [row.id]);
  const items = rows.map(camelize);
  return {
    ...camelize({ ...row, store_id: undefined }),
    items,
    totalQuantity: items.reduce((s, i) => s + i.quantity, 0),
    totalAmount: items.reduce((s, i) => s + i.quantity * i.unitCost, 0),
  };
}

// Sửa hoặc xóa phiếu: chỉ khi còn nháp; người chỉ có inventory:import thì chỉ đụng được phiếu do mình tạo
function assertCanModify(req, receipt) {
  if (receipt.status !== 'draft') {
    throw new HttpError(409, 'RECEIPT_CONFIRMED', 'Phiếu đã nhập kho nên không thể sửa hoặc xóa');
  }
  if (!req.storePermissions.includes('inventory:confirm') && receipt.created_by !== req.account.id) {
    throw new HttpError(403, 'FORBIDDEN', 'Chỉ người tạo phiếu hoặc người có quyền xác nhận mới sửa được phiếu này');
  }
}

// Chạy fn trong một transaction (lỗi thì hoàn tác, luôn trả kết nối về pool)
async function transaction(fn) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await fn(client);
    await client.query('COMMIT');
    return result;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}

// ---------- Mặt hàng để chọn khi lập phiếu ----------
router.get('/items', inStore('inventory:read', 'inventory:import'), route(async (req, res) => {
  const { q, type } = parse(listQuery, req.query);
  const { rows } = await pool.query(
    `SELECT * FROM (
       SELECT 'variant' AS item_type, v.id AS item_id, p.name || ' - ' || v.name AS name, v.sku, NULL::text AS unit, v.price
         FROM plant_variants v JOIN plants p ON p.id = v.plant_id WHERE p.store_id = ANY($1::bigint[])
       UNION ALL
       SELECT 'accessory', a.id, a.name, NULL, a.unit, a.price FROM accessories a WHERE a.store_id = ANY($1::bigint[])
     ) s
      WHERE ($2::text IS NULL OR s.name ILIKE $2 OR s.sku ILIKE $2) AND ($3::text IS NULL OR s.item_type = $3)
      ORDER BY s.name LIMIT 30`,
    [catalogStores(req.store), q ? likeOf(q) : null, type ?? null]);
  res.json({ data: rows.map(camelize) });
}));

// ---------- Tồn kho ----------
router.get('/stock', inStore('inventory:read'), route(async (req, res) => {
  const { page, pageSize, q, type } = parse(listQuery, req.query);
  const base = `SELECT sl.id, CASE WHEN sl.variant_id IS NOT NULL THEN 'variant' ELSE 'accessory' END AS item_type,
                       COALESCE(sl.variant_id, sl.accessory_id) AS item_id,
                       CASE WHEN sl.variant_id IS NOT NULL THEN p.name || ' - ' || v.name ELSE a.name END AS name,
                       v.sku, a.unit, sl.quantity, sl.updated_at
                  FROM stock_levels sl
                  LEFT JOIN plant_variants v ON v.id = sl.variant_id
                  LEFT JOIN plants p ON p.id = v.plant_id
                  LEFT JOIN accessories a ON a.id = sl.accessory_id
                 WHERE sl.store_id = $1`;
  const filter = 'WHERE ($2::text IS NULL OR s.name ILIKE $2 OR s.sku ILIKE $2) AND ($3::text IS NULL OR s.item_type = $3)';
  const args = [req.store.id, q ? likeOf(q) : null, type ?? null];
  const total = (await pool.query(`SELECT count(*)::int AS n FROM (${base}) s ${filter}`, args)).rows[0].n;
  const { rows } = await pool.query(
    `SELECT * FROM (${base}) s ${filter} ORDER BY s.name LIMIT $4 OFFSET $5`, [...args, pageSize, (page - 1) * pageSize]);
  res.json({ data: rows.map(camelize), meta: { page, pageSize, total } });
}));

// ---------- Phiếu nhập ----------
router.get('/receipts', inStore('inventory:read'), route(async (req, res) => {
  const { page, pageSize, q, status } = parse(listQuery, req.query);
  const where = ['r.store_id = $1'];
  const params = [req.store.id];
  if (status) { params.push(status); where.push(`r.status = $${params.length}`); }
  if (q) { params.push(likeOf(q)); where.push(`(r.code ILIKE $${params.length} OR r.supplier ILIKE $${params.length})`); }
  const clause = where.join(' AND ');
  const total = (await pool.query(`SELECT count(*)::int AS n FROM stock_receipts r WHERE ${clause}`, params)).rows[0].n;
  params.push(pageSize, (page - 1) * pageSize);
  const { rows } = await pool.query(
    `SELECT r.id, r.code, r.supplier, r.status, r.created_at, r.confirmed_at, cu.full_name AS created_by_name,
            (SELECT count(*)::int FROM stock_receipt_items i WHERE i.receipt_id = r.id) AS item_count,
            (SELECT COALESCE(sum(i.quantity), 0)::bigint FROM stock_receipt_items i WHERE i.receipt_id = r.id) AS total_quantity,
            (SELECT COALESCE(sum(i.quantity * i.unit_cost), 0)::bigint FROM stock_receipt_items i WHERE i.receipt_id = r.id) AS total_amount
       FROM stock_receipts r LEFT JOIN accounts cu ON cu.id = r.created_by
      WHERE ${clause} ORDER BY r.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  res.json({ data: rows.map(camelize), meta: { page, pageSize, total } });
}));

router.get('/receipts/:id', inStore('inventory:read'), byId(async (req, res, { ids }) => {
  res.json({ data: await receiptDto(await findReceipt(ids.id, req.store.id)) });
}));

router.post('/receipts', inStore('inventory:import'), route(async (req, res) => {
  const body = parse(createSchema, req.body);
  await validateItems(body.items, req.store);
  let receipt;
  try {
    receipt = await transaction(async (db) => {
      const { rows } = await db.query(
        `INSERT INTO stock_receipts (store_id, code, supplier, note, created_by)
         VALUES ($1, COALESCE($2::text, 'PN-' || to_char(now(), 'YYMMDD') || '-' || lpad(nextval('stock_receipt_seq')::text, 4, '0')), $3, $4, $5)
         RETURNING id`, [req.store.id, body.code ?? null, body.supplier ?? null, body.note ?? null, req.account.id]);
      await insertItems(db, rows[0].id, body.items);
      return findReceipt(rows[0].id, req.store.id, db);
    });
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'CONFLICT', 'Mã phiếu đã tồn tại', { code: 'Mã phiếu đã tồn tại' });
    throw e;
  }
  res.status(201).json({ data: await receiptDto(receipt) });
}));

router.patch('/receipts/:id', inStore('inventory:import', 'inventory:confirm'), byId(async (req, res, { ids }) => {
  const body = parse(updateSchema, req.body);
  if (body.items) await validateItems(body.items, req.store);
  const receipt = await transaction(async (db) => {
    const current = await findReceipt(ids.id, req.store.id, db, true); // khóa dòng để không đụng với xác nhận cùng lúc
    assertCanModify(req, current);
    await db.query(
      `UPDATE stock_receipts SET supplier = CASE WHEN $1::boolean THEN $2 ELSE supplier END,
                                 note = CASE WHEN $3::boolean THEN $4 ELSE note END WHERE id = $5`,
      [body.supplier !== undefined, body.supplier ?? null, body.note !== undefined, body.note ?? null, current.id]);
    if (body.items) {
      await db.query('DELETE FROM stock_receipt_items WHERE receipt_id = $1', [current.id]);
      await insertItems(db, current.id, body.items);
    }
    return findReceipt(current.id, req.store.id, db);
  });
  res.json({ data: await receiptDto(receipt) });
}));

router.delete('/receipts/:id', inStore('inventory:import', 'inventory:confirm'), byId(async (req, res, { ids }) => {
  await transaction(async (db) => {
    const current = await findReceipt(ids.id, req.store.id, db, true);
    assertCanModify(req, current);
    await db.query('DELETE FROM stock_receipts WHERE id = $1', [current.id]); // dòng hàng xóa theo (CASCADE)
  });
  res.json({ data: { id: ids.id, deleted: true } });
}));

// Xác nhận nhập kho: cộng số lượng vào tồn kho và khóa phiếu. Toàn bộ trong một transaction.
router.post('/receipts/:id/confirm', inStore('inventory:confirm'), byId(async (req, res, { ids }) => {
  const receipt = await transaction(async (db) => {
    const current = await findReceipt(ids.id, req.store.id, db, true); // hai người xác nhận cùng lúc: người sau phải chờ rồi bị từ chối
    if (current.status !== 'draft') throw new HttpError(409, 'ALREADY_CONFIRMED', 'Phiếu này đã được nhập kho rồi');
    const count = (await db.query('SELECT count(*)::int AS n FROM stock_receipt_items WHERE receipt_id = $1', [current.id])).rows[0].n;
    if (!count) throw new HttpError(400, 'VALIDATION_ERROR', 'Phiếu chưa có mặt hàng nào', { items: 'Cần ít nhất một mặt hàng' });

    await db.query(
      `INSERT INTO stock_levels (store_id, variant_id, quantity)
       SELECT $1, variant_id, quantity FROM stock_receipt_items WHERE receipt_id = $2 AND variant_id IS NOT NULL
       ON CONFLICT (store_id, variant_id) WHERE variant_id IS NOT NULL
       DO UPDATE SET quantity = stock_levels.quantity + EXCLUDED.quantity, updated_at = now()`, [req.store.id, current.id]);
    await db.query(
      `INSERT INTO stock_levels (store_id, accessory_id, quantity)
       SELECT $1, accessory_id, quantity FROM stock_receipt_items WHERE receipt_id = $2 AND accessory_id IS NOT NULL
       ON CONFLICT (store_id, accessory_id) WHERE accessory_id IS NOT NULL
       DO UPDATE SET quantity = stock_levels.quantity + EXCLUDED.quantity, updated_at = now()`, [req.store.id, current.id]);
    await db.query(
      "UPDATE stock_receipts SET status = 'confirmed', confirmed_by = $1, confirmed_at = now() WHERE id = $2",
      [req.account.id, current.id]);
    return findReceipt(current.id, req.store.id, db);
  });
  res.json({ data: await receiptDto(receipt) });
}));

module.exports = router;
