const pool = require('./db');
const { HttpError } = require('./errors');

const toDto = (r) => ({
  id: r.id,
  email: r.email,
  fullName: r.full_name,
  status: r.status,
  createdAt: r.created_at,
  updatedAt: r.updated_at,
});

const ACCOUNT_COLUMNS = 'id, email, full_name, status, created_at, updated_at';

async function insertAccount(email, passwordHash, fullName) {
  try {
    const { rows } = await pool.query(
      `INSERT INTO accounts (email, password_hash, full_name)
       VALUES ($1, $2, $3) RETURNING ${ACCOUNT_COLUMNS}`,
      [email, passwordHash, fullName]
    );
    return toDto(rows[0]);
  } catch (e) {
    if (e.code === '23505') {
      throw new HttpError(409, 'CONFLICT', 'Email đã được sử dụng', { email: 'Email đã được sử dụng' });
    }
    throw e;
  }
}

// Quyền cấp nền tảng: chỉ tính các role không gắn cửa hàng (store_id rỗng)
async function loadPermissions(accountId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT p.code
       FROM account_roles ar
       JOIN role_permissions rp ON rp.role_id = ar.role_id
       JOIN permissions p ON p.id = rp.permission_id
      WHERE ar.account_id = $1 AND ar.store_id IS NULL
      ORDER BY p.code`,
    [accountId]
  );
  return rows.map((r) => r.code);
}

async function loadRoles(accountId) {
  const { rows } = await pool.query(
    `SELECT r.id AS role_id, r.name, r.scope, ar.store_id, ar.assigned_at
       FROM account_roles ar
       JOIN roles r ON r.id = ar.role_id
      WHERE ar.account_id = $1
      ORDER BY r.name, ar.store_id`,
    [accountId]
  );
  return rows.map((r) => ({
    roleId: r.role_id,
    name: r.name,
    scope: r.scope,
    storeId: r.store_id,
    assignedAt: r.assigned_at,
  }));
}

// Quyền của tài khoản trong một cửa hàng cụ thể. Vai trò gán ở cửa hàng chính cũng áp dụng cho
// các chi nhánh của nó (chủ cửa hàng quản lý luôn chi nhánh).
async function loadStorePermissions(accountId, storeId) {
  const { rows } = await pool.query(
    `SELECT DISTINCT p.code
       FROM account_roles ar
       JOIN role_permissions rp ON rp.role_id = ar.role_id
       JOIN permissions p ON p.id = rp.permission_id
      WHERE ar.account_id = $1
        AND ar.store_id IS NOT NULL
        AND ar.store_id IN ($2::bigint, (SELECT parent_id FROM stores WHERE id = $2::bigint))`,
    [accountId, storeId]
  );
  return rows.map((r) => r.code);
}

const camelize = (row) =>
  Object.fromEntries(Object.entries(row).map(([k, v]) => [k.replace(/_([a-z])/g, (_, c) => c.toUpperCase()), v]));

module.exports = { toDto, ACCOUNT_COLUMNS, insertAccount, loadPermissions, loadStorePermissions, loadRoles, camelize };
