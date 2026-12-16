const router = require('express').Router();
const pool = require('../db');
const { HttpError, wrap } = require('../errors');
const { schemas, parse } = require('../schemas');
const { authenticate, can } = require('../middleware');

router.use(authenticate);

// Vai trò này luôn giữ mọi quyền và không sửa được, tránh việc tự khóa mất quyền quản trị
const LOCKED_ROLE = 'platform_admin';

const toDto = (r) => ({
  id: r.id,
  name: r.name,
  scope: r.scope,
  description: r.description,
  isSystem: r.is_system,
  locked: r.name === LOCKED_ROLE,
});

const idOf = (req) => {
  const r = schemas.id.safeParse(req.params.id);
  if (!r.success) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy vai trò');
  return r.data;
};

async function getRole(id, db = pool) {
  const { rows } = await db.query('SELECT * FROM roles WHERE id = $1', [id]);
  if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy vai trò');
  return rows[0];
}

const nameTaken = () => new HttpError(409, 'CONFLICT', 'Tên vai trò đã tồn tại', { name: 'Tên vai trò đã tồn tại' });

const permissionsOf = async (roleId, db = pool) =>
  (await db.query(
    `SELECT p.id, p.code, p.description
       FROM role_permissions rp JOIN permissions p ON p.id = rp.permission_id
      WHERE rp.role_id = $1 ORDER BY p.code`,
    [roleId]
  )).rows;

router.get('/', can('role:read'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT r.*,
            (SELECT count(*)::int FROM role_permissions rp WHERE rp.role_id = r.id) AS permission_count,
            (SELECT count(*)::int FROM account_roles ar WHERE ar.role_id = r.id) AS account_count
       FROM roles r ORDER BY r.id`
  );
  res.json({ data: rows.map((r) => ({ ...toDto(r), permissionCount: r.permission_count, accountCount: r.account_count })) });
}));

router.get('/:id', can('role:read'), wrap(async (req, res) => {
  const role = await getRole(idOf(req));
  res.json({ data: { ...toDto(role), permissions: await permissionsOf(role.id) } });
}));

router.post('/', can('role:create'), wrap(async (req, res) => {
  const body = parse(schemas.createRole, req.body);
  try {
    const { rows } = await pool.query(
      'INSERT INTO roles (name, scope, description) VALUES ($1, $2, $3) RETURNING *',
      [body.name, body.scope, body.description || null]
    );
    res.status(201).json({ data: { ...toDto(rows[0]), permissions: [] } });
  } catch (e) {
    if (e.code === '23505') throw nameTaken();
    throw e;
  }
}));

router.patch('/:id', can('role:update'), wrap(async (req, res) => {
  const role = await getRole(idOf(req));
  const body = parse(schemas.updateRole, req.body);
  if (role.name === LOCKED_ROLE) {
    throw new HttpError(409, 'ROLE_LOCKED', 'Vai trò này được khóa, không thể chỉnh sửa');
  }
  if (role.is_system && body.name && body.name !== role.name) {
    throw new HttpError(409, 'ROLE_PROTECTED', 'Không đổi tên vai trò hệ thống', { name: 'Không đổi tên vai trò hệ thống' });
  }
  try {
    const { rows } = await pool.query(
      `UPDATE roles SET name = COALESCE($1, name),
                        description = CASE WHEN $2::boolean THEN $3 ELSE description END
        WHERE id = $4 RETURNING *`,
      [body.name ?? null, body.description !== undefined, body.description || null, role.id]
    );
    res.json({ data: { ...toDto(rows[0]), permissions: await permissionsOf(role.id) } });
  } catch (e) {
    if (e.code === '23505') throw nameTaken();
    throw e;
  }
}));

router.delete('/:id', can('role:delete'), wrap(async (req, res) => {
  const role = await getRole(idOf(req));
  if (role.is_system) {
    throw new HttpError(409, 'ROLE_PROTECTED', 'Không thể xóa vai trò hệ thống');
  }
  const used = (await pool.query('SELECT count(*)::int AS n FROM account_roles WHERE role_id = $1', [role.id])).rows[0].n;
  if (used > 0) {
    throw new HttpError(409, 'ROLE_IN_USE', `Vai trò đang được gán cho ${used} tài khoản, hãy gỡ trước khi xóa`);
  }
  await pool.query('DELETE FROM roles WHERE id = $1', [role.id]); // role_permissions xóa theo (ON DELETE CASCADE)
  res.json({ data: { id: role.id, deleted: true } });
}));

router.get('/:id/permissions', can('role:read'), wrap(async (req, res) => {
  const role = await getRole(idOf(req));
  res.json({ data: await permissionsOf(role.id) });
}));

// Thay toàn bộ tập quyền của vai trò bằng danh sách gửi lên (trong một transaction)
router.put('/:id/permissions', can('role:update'), wrap(async (req, res) => {
  const id = idOf(req);
  const { permissionIds } = parse(schemas.setPermissions, req.body);
  const ids = [...new Set(permissionIds)];

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const role = await getRole(id, client);
    if (role.name === LOCKED_ROLE) {
      throw new HttpError(409, 'ROLE_LOCKED', 'Vai trò này được khóa, không thể chỉnh sửa quyền');
    }
    const found = (await client.query('SELECT id FROM permissions WHERE id = ANY($1::bigint[])', [ids])).rows.map((r) => r.id);
    const unknown = ids.filter((x) => !found.includes(x));
    if (unknown.length) {
      throw new HttpError(400, 'VALIDATION_ERROR', 'Có quyền không tồn tại', { permissionIds: `Quyền không tồn tại: ${unknown.join(', ')}` });
    }
    await client.query('DELETE FROM role_permissions WHERE role_id = $1', [id]);
    if (ids.length) {
      await client.query(
        'INSERT INTO role_permissions (role_id, permission_id) SELECT $1, unnest($2::bigint[])',
        [id, ids]
      );
    }
    await client.query('COMMIT');
    res.json({ data: await permissionsOf(id) });
  } catch (e) {
    await client.query('ROLLBACK');
    throw e;
  } finally {
    client.release();
  }
}));

module.exports = router;
