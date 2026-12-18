const jwt = require('jsonwebtoken');
const pool = require('./db');
const config = require('./config');
const { HttpError } = require('./errors');
const { parseId } = require('./ids');
const { ACCOUNT_COLUMNS, loadPermissions, loadStorePermissions } = require('./lib');

async function authenticate(req, res, next) {
  try {
    const [type, token] = (req.headers.authorization || '').split(' ');
    if (type !== 'Bearer' || !token) {
      throw new HttpError(401, 'UNAUTHENTICATED', 'Chưa đăng nhập');
    }
    let payload;
    try {
      payload = jwt.verify(token, config.jwtSecret, { algorithms: ['HS256'] });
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

// Phân quyền theo cửa hàng. Quyền hiệu lực trong một cửa hàng = quyền cấp nền tảng + quyền của các
// vai trò gán ở cửa hàng đó (hoặc ở cửa hàng chính nếu đó là chi nhánh).
// Cửa hàng đang tạm ngưng thì chỉ quyền cấp nền tảng còn tác dụng.
function storeGuard(codes, getRaw, source) {
  return async (req, res, next) => {
    try {
      const id = parseId(getRaw(req));
      if (!id) {
        throw source === 'header'
          ? new HttpError(400, 'VALIDATION_ERROR', 'Thiếu hoặc sai header X-Store-Id (mã cửa hàng đang làm việc)', {
              storeId: 'Hãy chọn cửa hàng đang làm việc',
            })
          : new HttpError(404, 'NOT_FOUND', 'Không tìm thấy cửa hàng');
      }
      const platform = (req.permissions ??= await loadPermissions(req.account.id));
      const own = await loadStorePermissions(req.account.id, id);
      const perms = [...new Set([...platform, ...own])];
      if (!codes.some((c) => perms.includes(c))) {
        throw new HttpError(403, 'FORBIDDEN', 'Bạn không có quyền thực hiện thao tác này');
      }
      const { rows } = await pool.query('SELECT id, name, parent_id, status FROM stores WHERE id = $1', [id]);
      if (!rows[0]) throw new HttpError(404, 'NOT_FOUND', 'Không tìm thấy cửa hàng');
      if (rows[0].status !== 'active' && !codes.some((c) => platform.includes(c))) {
        throw new HttpError(403, 'STORE_SUSPENDED', 'Cửa hàng đang tạm ngưng hoạt động');
      }
      req.store = rows[0];
      req.storePermissions = perms;
      next();
    } catch (e) {
      next(e);
    }
  };
}

// inStore: cửa hàng lấy từ header X-Store-Id (dữ liệu thuộc cửa hàng: danh mục, cây, phụ kiện)
const inStore = (...codes) => storeGuard(codes, (req) => req.headers['x-store-id'], 'header');
// onStoreParam: cửa hàng lấy từ :id trên đường dẫn (quản lý chính cửa hàng đó)
const onStoreParam = (...codes) => storeGuard(codes, (req) => req.params.id, 'param');

module.exports = { authenticate, can, inStore, onStoreParam };
