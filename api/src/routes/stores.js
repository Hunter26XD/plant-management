// Cửa hàng và chi nhánh dùng chung một bảng: chi nhánh là cửa hàng có parent_id trỏ tới cửa hàng chính.
const router = require('express').Router();
const pool = require('../db');
const { HttpError, wrap } = require('../errors');
const { parse } = require('../schemas');
const { camelize, loadPermissions, loadStorePermissions } = require('../lib');
const { authenticate, onStoreParam } = require('../middleware');
const { text, optText, optId, z } = require('../crud');
const { pageNumber } = require('../ids');

router.use(authenticate);

const phone = z.preprocess((v) => (v === '' ? null : v),
  z.string().trim().regex(/^[0-9+\-\s()]{6,20}$/, 'Số điện thoại không hợp lệ').nullable().optional());
const createSchema = z.object({ name: text('Tên cửa hàng', 150), address: optText('Địa chỉ', 255), phone, parentId: optId('Cửa hàng chính') });
const updateSchema = z
  .object({
    name: text('Tên cửa hàng', 150), address: optText('Địa chỉ', 255), phone,
    status: z.enum(['active', 'suspended'], { errorMap: () => ({ message: 'Trạng thái không hợp lệ' }) }),
  })
  .partial()
  .refine((o) => Object.keys(o).length > 0, { message: 'Cần ít nhất một trường để cập nhật' });
const listQuery = z.object({
  page: pageNumber,
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
});

const SELECT = `s.id, s.name, s.address, s.phone, s.status, s.parent_id, s.created_at, ps.name AS parent_name`;
const FROM = 'FROM stores s LEFT JOIN stores ps ON ps.id = s.parent_id';

const dto = (row) => ({ ...camelize(row), isBranch: row.parent_id !== null });

async function getStore(id) {
  const { rows } = await pool.query(`SELECT ${SELECT} ${FROM} WHERE s.id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy cửa hàng');
  return rows[0];
}

// Danh sách các cửa hàng mà người dùng được xem: tất cả (nếu có quyền cấp nền tảng) hoặc
// cửa hàng được gán vai trò có store:read, cộng các chi nhánh của chúng.
router.get('/', wrap(async (req, res) => {
  const { page, pageSize, q } = parse(listQuery, req.query);
  const platform = (req.permissions ??= await loadPermissions(req.account.id));
  const where = [];
  const params = [];
  if (!platform.includes('store:read')) {
    params.push(req.account.id);
    where.push(`s.id IN (
      SELECT s2.id FROM stores s2
        JOIN account_roles ar ON ar.account_id = $${params.length} AND ar.store_id IS NOT NULL
                             AND (ar.store_id = s2.id OR ar.store_id = s2.parent_id)
        JOIN role_permissions rp ON rp.role_id = ar.role_id
        JOIN permissions p ON p.id = rp.permission_id AND p.code = 'store:read')`);
  }
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(s.name ILIKE $${params.length} OR s.address ILIKE $${params.length})`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const total = (await pool.query(`SELECT count(*)::int AS n FROM stores s ${clause}`, params)).rows[0].n;
  params.push(pageSize, (page - 1) * pageSize);
  // Cửa hàng chính đứng trước, chi nhánh của nó nằm ngay sau
  const { rows } = await pool.query(
    `SELECT ${SELECT} ${FROM} ${clause}
      ORDER BY COALESCE(s.parent_id, s.id), (s.parent_id IS NOT NULL), s.id
      LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
  res.json({ data: rows.map(dto), meta: { page, pageSize, total } });
}));

router.get('/:id', onStoreParam('store:read'), wrap(async (req, res) => {
  res.json({ data: dto(await getStore(req.store.id)) });
}));

router.post('/', wrap(async (req, res) => {
  const body = parse(createSchema, req.body);
  const platform = (req.permissions ??= await loadPermissions(req.account.id));
  if (body.parentId) {
    // Tạo chi nhánh: cần quyền store:create trong cửa hàng chính
    const parent = (await pool.query('SELECT id, parent_id, status FROM stores WHERE id = $1', [body.parentId])).rows[0];
    const own = parent ? await loadStorePermissions(req.account.id, parent.id) : [];
    if (![...platform, ...own].includes('store:create')) {
      throw new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    if (!parent) throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { parentId: 'Cửa hàng chính không tồn tại' });
    if (parent.parent_id) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { parentId: 'Chi nhánh không thể có chi nhánh con' });
    }
  } else if (!platform.includes('store:create')) {
    throw new HttpError(403, 'FORBIDDEN', 'Chỉ quản trị nền tảng mới tạo được cửa hàng mới');
  }
  const { rows } = await pool.query(
    'INSERT INTO stores (name, address, phone, parent_id) VALUES ($1, $2, $3, $4) RETURNING id',
    [body.name, body.address ?? null, body.phone ?? null, body.parentId ?? null]);
  res.status(201).json({ data: dto(await getStore(rows[0].id)) });
}));

router.patch('/:id', onStoreParam('store:update'), wrap(async (req, res) => {
  const data = parse(updateSchema, req.body);
  const map = { name: 'name', address: 'address', phone: 'phone', status: 'status' };
  const keys = Object.keys(data).filter((k) => map[k]);
  await pool.query(
    `UPDATE stores SET ${keys.map((k, i) => `${map[k]} = $${i + 1}`).join(', ')} WHERE id = $${keys.length + 1}`,
    [...keys.map((k) => data[k]), req.store.id]);
  res.json({ data: dto(await getStore(req.store.id)) });
}));

router.delete('/:id', onStoreParam('store:delete'), wrap(async (req, res) => {
  const id = req.store.id;
  const { rows } = await pool.query(
    `SELECT (SELECT count(*)::int FROM stores WHERE parent_id = $1) AS branches,
            (SELECT count(*)::int FROM categories WHERE store_id = $1) AS categories,
            (SELECT count(*)::int FROM plants WHERE store_id = $1) AS plants,
            (SELECT count(*)::int FROM accessories WHERE store_id = $1) AS accessories,
            (SELECT count(*)::int FROM stock_receipts WHERE store_id = $1) AS receipts,
            (SELECT count(*)::int FROM account_roles WHERE store_id = $1) AS staff`, [id]);
  const c = rows[0];
  const parts = [
    c.branches && `${c.branches} chi nhánh`, c.categories && `${c.categories} danh mục`, c.plants && `${c.plants} cây`,
    c.accessories && `${c.accessories} phụ kiện`, c.receipts && `${c.receipts} phiếu nhập kho`, c.staff && `${c.staff} phân quyền nhân sự`,
  ].filter(Boolean);
  if (parts.length) {
    throw new HttpError(409, 'STORE_IN_USE', `Cửa hàng còn ${parts.join(', ')}, hãy xóa hoặc gỡ chúng trước`);
  }
  await pool.query('DELETE FROM stores WHERE id = $1', [id]);
  res.json({ data: { id, deleted: true } });
}));

module.exports = router;
