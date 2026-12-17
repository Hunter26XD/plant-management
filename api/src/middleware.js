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

// Middleware phân quyền. Mặc định từ chối: không có quyền thì 403.
//   can('account:read')                 -> cần quyền đó
//   can('role:update', 'role:create')   -> chỉ cần MỘT trong các quyền (hoặc)
//   router.get('/', can('a'), can('b'), ...) -> cần CẢ HAI (và)
// Quyền được đọc từ database ở mỗi request (nhớ lại trong req nên gọi nhiều can() chỉ truy vấn một lần),
// vì vậy đổi cấu hình quyền có hiệu lực ngay ở request kế tiếp.
const can = (...codes) => async (req, res, next) => {
  try {
    if (!req.permissions) req.permissions = await loadPermissions(req.account.id);
    if (!codes.some((code) => req.permissions.includes(code))) {
      throw new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
    }
    next();
  } catch (e) {
    next(e);
  }
};

module.exports = { authenticate, can };
