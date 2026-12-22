const router = require('express').Router();
const bcrypt = require('bcryptjs');
const pool = require('../db');
const { HttpError, wrap } = require('../errors');
const { schemas, parse } = require('../schemas');
const { toDto, ACCOUNT_COLUMNS, insertAccount, loadRoles } = require('../lib');
const { authenticate, can } = require('../middleware');
const { parseId } = require('../ids');

router.use(authenticate);

const idOf = (req) => {
  const r = schemas.id.safeParse(req.params.id);
  if (!r.success) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản');
  return r.data;
};

async function getAccount(id) {
  const { rows } = await pool.query(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE id = $1`, [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản');
  return rows[0];
}

router.get('/', can('account:read'), wrap(async (req, res) => {
  const { page, pageSize, q, status } = parse(schemas.listQuery, req.query);
  const where = [];
  const params = [];
  if (q) {
    params.push(`%${q.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(email ILIKE $${params.length} OR full_name ILIKE $${params.length})`);
  }
  if (status) {
    params.push(status);
    where.push(`status = $${params.length}`);
  }
  const clause = where.length ? `WHERE ${where.join(' AND ')}` : '';

  const total = (await pool.query(`SELECT count(*)::int AS n FROM accounts ${clause}`, params)).rows[0].n;
  params.push(pageSize, (page - 1) * pageSize);
  const { rows } = await pool.query(
    `SELECT ${ACCOUNT_COLUMNS} FROM accounts ${clause}
      ORDER BY id DESC LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params
  );
  res.json({ data: rows.map(toDto), meta: { page, pageSize, total } });
}));

router.post('/', can('account:create'), wrap(async (req, res) => {
  const body = parse(schemas.createAccount, req.body);
  const hash = await bcrypt.hash(body.password, 10);
  res.status(201).json({ data: await insertAccount(body.email, hash, body.fullName) });
}));

router.get('/:id', can('account:read'), wrap(async (req, res) => {
  const account = await getAccount(idOf(req));
  res.json({ data: { ...toDto(account), roles: await loadRoles(account.id) } });
}));

router.patch('/:id', can('account:update'), wrap(async (req, res) => {
  const id = idOf(req);
  const body = parse(schemas.updateAccount, req.body);
  await getAccount(id);
  try {
    const { rows } = await pool.query(
      `UPDATE accounts SET email = COALESCE($1, email), full_name = COALESCE($2, full_name)
        WHERE id = $3 RETURNING ${ACCOUNT_COLUMNS}`,
      [body.email ?? null, body.fullName ?? null, id]
    );
    res.json({ data: toDto(rows[0]) });
  } catch (e) {
    if (e.code === '23505') {
      throw new HttpError(409, 'CONFLICT', 'Email đã được sử dụng', { email: 'Email đã được sử dụng' });
    }
    throw e;
  }
}));

router.patch('/:id/status', can('account:update'), wrap(async (req, res) => {
  const id = idOf(req);
  const { status } = parse(schemas.status, req.body);
  if (id === req.account.id && status !== 'active') {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Không thể tự khóa chính mình', { status: 'Không thể tự khóa chính mình' });
  }
  await getAccount(id);
  const { rows } = await pool.query(
    `UPDATE accounts SET status = $1 WHERE id = $2 RETURNING ${ACCOUNT_COLUMNS}`,
    [status, id]
  );
  res.json({ data: toDto(rows[0]) });
}));

router.delete('/:id', can('account:delete'), wrap(async (req, res) => {
  const id = idOf(req);
  if (id === req.account.id) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Không thể tự xóa chính mình');
  }
  await getAccount(id);
  await pool.query('DELETE FROM accounts WHERE id = $1', [id]);
  res.json({ data: { id, deleted: true } });
}));

// ----- Role của tài khoản -----
router.get('/:id/roles', can('role:read'), wrap(async (req, res) => {
  const id = idOf(req);
  await getAccount(id);
  res.json({ data: await loadRoles(id) });
}));

router.post('/:id/roles', can('role:assign'), wrap(async (req, res) => {
  const id = idOf(req);
  const { roleId, storeId } = parse(schemas.assignRole, req.body);
  await getAccount(id);
  try {
    await pool.query('INSERT INTO account_roles (account_id, role_id, store_id) VALUES ($1, $2, $3)', [
      id, roleId, storeId ?? null,
    ]);
  } catch (e) {
    if (e.code === '23505') throw new HttpError(409, 'CONFLICT', 'Tài khoản đã có role này');
    if (e.code === '23503') throw new HttpError(400, 'VALIDATION_ERROR', 'Role hoặc cửa hàng không tồn tại');
    if (e.code === 'P0001') {
      const msg = e.message.includes('requires')
        ? 'Role theo cửa hàng cần chọn cửa hàng'
        : 'Role cấp nền tảng không gắn với cửa hàng';
      throw new HttpError(400, 'VALIDATION_ERROR', msg, { storeId: msg });
    }
    throw e;
  }
  res.status(201).json({ data: await loadRoles(id) });
}));

router.delete('/:id/roles/:roleId', can('role:assign'), wrap(async (req, res) => {
  const id = idOf(req);
  const roleId = schemas.id.safeParse(req.params.roleId);
  if (!roleId.success) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy role');
  if (id === req.account.id) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Không thể gỡ role của chính mình');
  }
  const store = req.query.storeId === undefined ? null : parseId(req.query.storeId);
  if (req.query.storeId !== undefined && store === null) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Mã cửa hàng không hợp lệ', { storeId: 'Mã cửa hàng không hợp lệ' });
  }
  const { rowCount } = await pool.query(
    `DELETE FROM account_roles
      WHERE account_id = $1 AND role_id = $2 AND store_id IS NOT DISTINCT FROM $3::bigint`,
    [id, roleId.data, store]
  );
  if (!rowCount) throw new HttpError(404, 'NOT_FOUND', 'Tài khoản không có role này');
  res.json({ data: await loadRoles(id) });
}));

module.exports = router;
