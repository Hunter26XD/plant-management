const jwt = require('jsonwebtoken');
const pool = require('./db');
const config = require('./config');
const { HttpError } = require('./errors');
const { ACCOUNT_COLUMNS, loadPermissions } = require('./lib');

async function authenticate(req, res, next) {
  try {
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Chưa đăng nhập');
    }
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret);
    } catch {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Token không hợp lệ hoặc đã hết hạn');
    }
    const { rows } = await pool.query(`SELECT ${ACCOUNT_COLUMNS} FROM accounts WHERE id = $1`, [payload.sub]);
    const account = rows[0];
    if (!account || account.status !== 'active') {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Tài khoản không còn hiệu lực');
    }
    req.account = account;
    next();
  } catch (e) {
    next(e);
  }
}

// Mặc định từ chối: không có quyền thì 403
const can = (permission) => async (req, res, next) => {
  try {
    const permissions = await loadPermissions(req.account.id);
    if (!permissions.includes(permission)) {
      throw new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    next();
  } catch (e) {
    next(e);
  }
};

module.exports = { authenticate, can };
