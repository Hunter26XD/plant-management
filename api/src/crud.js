// Khuôn CRUD dùng chung cho các tài nguyên thuộc một cửa hàng (danh mục, cây, biến thể, phụ kiện).
// Mỗi tài nguyên chỉ cần khai báo bảng, câu SELECT, schema kiểm tra dữ liệu và thông báo lỗi.
const express = require('express');
const { z } = require('zod');
const pool = require('./db');
const { HttpError, wrap } = require('./errors');
const { parse } = require('./schemas');
const { camelize } = require('./lib');
const { idNumber, pageNumber, parseId } = require('./ids');
const { authenticate, inStore } = require('./middleware');

// ----- Các mảnh schema dùng lại -----
const text = (label, max) =>
  z.string({ required_error: `${label} là bắt buộc`, invalid_type_error: `${label} không hợp lệ` })
    .trim().min(1, `${label} là bắt buộc`).max(max, `${label} tối đa ${max} ký tự`);
const optText = (label, max) =>
  z.preprocess((v) => (v === '' ? null : v),
    z.string({ invalid_type_error: `${label} không hợp lệ` }).trim().max(max, `${label} tối đa ${max} ký tự`).nullable().optional());
const optId = (label) =>
  z.preprocess((v) => (v === '' ? null : v),
    idNumber(`${label} không hợp lệ`).nullable().optional());
const money = (label) =>
  z.preprocess((v) => (v === '' || v === null ? undefined : v),
    z.coerce.number({ invalid_type_error: `${label} không hợp lệ` })
      .int(`${label} phải là số nguyên (đồng)`).min(0, `${label} không được âm`).max(1e12, `${label} quá lớn`).optional());
const bool = z.boolean({ invalid_type_error: 'Trạng thái không hợp lệ' }).optional();

const listQuery = z.object({
  page: pageNumber,
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  active: z.enum(['true', 'false']).optional(),
  categoryId: idNumber().optional(),
});

const nonEmpty = (o) => Object.keys(o).length > 0;

function crudRouter(cfg) {
  const { table, perm, select, joins = '', searchCols = [], columns, createSchema, parent, validate } = cfg;
  const updateSchema = createSchema.partial().refine(nonEmpty, { message: 'Cần ít nhất một trường để cập nhật' });
  const router = express.Router({ mergeParams: true });
  if (!parent) router.use(authenticate); // biến thể nằm dưới /plants nên đã được xác thực ở router cha

  // Phạm vi dữ liệu: theo cửa hàng, hoặc theo cây cha (với biến thể)
  async function scopeOf(req) {
    if (!parent) return { col: 'store_id', val: req.store.id };
    const pid = parseId(req.params[parent.param]);
    const ok = pid &&
      (await pool.query(`SELECT 1 FROM ${parent.table} WHERE id = $1 AND store_id = $2`, [pid, req.store.id])).rowCount;
    if (!ok) throw new HttpError(404, 'NOT_FOUND', parent.notFound);
    return { col: parent.column, val: pid };
  }

  // Chuẩn hóa context dùng chung cho mọi CRUD handler: scope + các ID trên URL.
  // Tên tham số có thể truyền dạng 'id' hoặc ':id'.
  const wrapCrud = (idParams, handler) => wrap(async (req, res) => {
    const scope = await scopeOf(req);
    const ids = {};

    for (const rawName of idParams) {
      const name = rawName.replace(/^:/, '');
      const id = parseId(req.params[name]);
      if (!id) throw new HttpError(404, 'NOT_FOUND', cfg.notFound);
      ids[name] = id;
    }

    return handler(req, res, { scope, ids });
  });

  async function fetchOne(id, scope) {
    const { rows } = await pool.query(
      `SELECT ${select} FROM ${table} t ${joins} WHERE t.id = $1 AND t.${scope.col} = $2`, [id, scope.val]);
    if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', cfg.notFound);
    return camelize(rows[0]);
  }

  const dbError = (e) => {
    if (e.code === '23505') {
      return new HttpError(409, 'CONFLICT', cfg.uniqueMessage, { [cfg.uniqueField]: cfg.uniqueMessage });
    }
    if (e.code === '23503') return new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu tham chiếu không tồn tại');
    return e;
  };

  router.get('/', inStore(`${perm}:read`), wrapCrud([], async (req, res, { scope }) => {
    const query = parse(listQuery, req.query);
    const where = [`t.${scope.col} = $1`];
    const params = [scope.val];
    if (query.q && searchCols.length) {
      params.push(`%${query.q.replace(/[\\%_]/g, '\\$&')}%`);
      where.push(`(${searchCols.map((c) => `${c} ILIKE $${params.length}`).join(' OR ')})`);
    }
    if (query.active !== undefined) {
      params.push(query.active === 'true');
      where.push(`t.active = $${params.length}`);
    }
    if (query.categoryId && cfg.filterCategory) {
      params.push(query.categoryId);
      where.push(`t.category_id = $${params.length}`);
    }
    const clause = where.join(' AND ');
    const total = (await pool.query(`SELECT count(*)::int AS n FROM ${table} t WHERE ${clause}`, params)).rows[0].n;
    params.push(query.pageSize, (query.page - 1) * query.pageSize);
    const { rows } = await pool.query(
      `SELECT ${select} FROM ${table} t ${joins} WHERE ${clause}
        ORDER BY t.id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`, params);
    res.json({ data: rows.map(camelize), meta: { page: query.page, pageSize: query.pageSize, total } });
  }));

  router.get('/:id', inStore(`${perm}:read`), wrapCrud([':id'], async (req, res, { scope, ids }) => {
    res.json({ data: await fetchOne(ids.id, scope) });
  }));

  router.post('/', inStore(`${perm}:create`), wrapCrud([], async (req, res, { scope }) => {
    const data = parse(createSchema, req.body);
    if (validate) await validate(data, req);
    const keys = Object.keys(data).filter((k) => columns[k]);
    const cols = [scope.col, ...keys.map((k) => columns[k])];
    const params = [scope.val, ...keys.map((k) => data[k])];
    let id;
    try {
      const { rows } = await pool.query(
        `INSERT INTO ${table} (${cols.join(', ')}) VALUES (${params.map((_, i) => `$${i + 1}`).join(', ')}) RETURNING id`, params);
      id = rows[0].id;
    } catch (e) { throw dbError(e); }
    res.status(201).json({ data: await fetchOne(id, scope) });
  }));

  router.patch('/:id', inStore(`${perm}:update`), wrapCrud([':id'], async (req, res, { scope, ids }) => {
    const id = ids.id;
    const data = parse(updateSchema, req.body);
    await fetchOne(id, scope);
    if (validate) await validate(data, req);
    const keys = Object.keys(data).filter((k) => columns[k]);
    const params = [...keys.map((k) => data[k]), id, scope.val];
    try {
      await pool.query(
        `UPDATE ${table} SET ${keys.map((k, i) => `${columns[k]} = $${i + 1}`).join(', ')}
          WHERE id = $${keys.length + 1} AND ${scope.col} = $${keys.length + 2}`, params);
    } catch (e) { throw dbError(e); }
    res.json({ data: await fetchOne(id, scope) });
  }));

  router.delete('/:id', inStore(`${perm}:delete`), wrapCrud([':id'], async (req, res, { scope, ids }) => {
    const id = ids.id;
    try {
      const { rowCount } = await pool.query(`DELETE FROM ${table} WHERE id = $1 AND ${scope.col} = $2`, [id, scope.val]);
      if (!rowCount) throw new HttpError(404, 'NOT_FOUND', cfg.notFound);
    } catch (e) {
      if (e.code === '23503') throw new HttpError(409, 'IN_USE', cfg.inUseMessage);
      throw e;
    }
    res.json({ data: { id, deleted: true } });
  }));

  return router;
}

// Danh mục (nếu có) phải thuộc đúng cửa hàng đang làm việc
async function checkCategory(data, req) {
  if (!data.categoryId) return;
  const ok = (await pool.query('SELECT 1 FROM categories WHERE id = $1 AND store_id = $2', [data.categoryId, req.store.id])).rowCount;
  if (!ok) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { categoryId: 'Danh mục không tồn tại trong cửa hàng này' });
  }
}

module.exports = { crudRouter, checkCategory, text, optText, optId, money, bool, z };
