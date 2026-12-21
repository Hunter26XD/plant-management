const router = require('express').Router();
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../db');
const config = require('../config');
const { HttpError, wrap } = require('../errors');
const { schemas, parse } = require('../schemas');
const { toDto, insertAccount, loadPermissions, loadStorePermissions, loadRoles } = require('../lib');
const { authenticate } = require('../middleware');
const { parseId } = require('../ids');

// Giới hạn đăng nhập sai: 5 lần mỗi 15 phút cho mỗi cặp IP và email (lưu trong bộ nhớ)
const MAX_FAILS = 5;
const WINDOW_MS = 15 * 60 * 1000;
const MAX_TRACKED_KEYS = 5000;
const fails = new Map();
const failKey = (req, email) => `${req.ip}|${email}`;

function checkLimit(key) {
  const entry = fails.get(key);
  if (entry && entry.resetAt > Date.now() && entry.count >= MAX_FAILS) {
    throw new HttpError(429, 'TOO_MANY_ATTEMPTS', 'Đăng nhập sai quá nhiều lần, hãy thử lại sau 15 phút');
  }
}
function pruneExpired(now = Date.now()) {
  for (const [storedKey, entry] of fails) {
    if (entry.resetAt <= now) fails.delete(storedKey);
  }
}

function addFail(key) {
  const now = Date.now();
  // Dọn entry hết hạn trước mỗi lần ghi để Map không giữ dữ liệu cũ vô thời hạn.
  pruneExpired(now);

  const entry = fails.get(key);
  if (entry && entry.resetAt > now) {
    entry.count += 1;
    return;
  }

  // Giới hạn cứng số key: IP/email phân tán không thể làm Map tăng vô hạn.
  if (fails.size >= MAX_TRACKED_KEYS) {
    const oldestKey = fails.keys().next().value;
    if (oldestKey !== undefined) fails.delete(oldestKey);
  }
  fails.set(key, { count: 1, resetAt: now + WINDOW_MS });
}

// Dùng để so sánh khi email không tồn tại, tránh lộ thông tin qua thời gian phản hồi
const DUMMY_HASH = bcrypt.hashSync('khong-ton-tai', 10);

router.post('/register', wrap(async (req, res) => {
  const body = parse(schemas.register, req.body);
  const hash = await bcrypt.hash(body.password, 10);
  const account = await insertAccount(body.email, hash, body.fullName);
  res.status(201).json({ data: account });
}));

router.post('/login', wrap(async (req, res) => {
  const body = parse(schemas.login, req.body);
  const key = failKey(req, body.email);
  checkLimit(key);

  const { rows } = await pool.query('SELECT * FROM accounts WHERE lower(email) = lower($1)', [body.email]);
  const row = rows[0];
  const ok = await bcrypt.compare(body.password, row ? row.password_hash : DUMMY_HASH);
  if (!row || !ok) {
    addFail(key);
    throw new HttpError(401, 'UNAUTHENTICATED', 'Email hoặc mật khẩu không đúng');
  }
  if (row.status !== 'active') {
    throw new HttpError(403, 'ACCOUNT_INACTIVE', 'Tài khoản đã bị khóa hoặc vô hiệu hóa');
  }
  fails.delete(key);

  const token = jwt.sign({ sub: row.id }, config.jwtSecret, { algorithm: 'HS256', expiresIn: config.jwtExpiresIn });
  res.json({ data: { token, account: toDto(row) } });
}));

router.get('/me', authenticate, wrap(async (req, res) => {
  const [roles, permissions] = await Promise.all([loadRoles(req.account.id), loadPermissions(req.account.id)]);
  // Quyền trong cửa hàng đang chọn (header X-Store-Id): quyền nền tảng cộng quyền của vai trò ở cửa hàng đó
  const storeId = parseId(req.headers['x-store-id']);
  let permissionsInStore = permissions;
  if (storeId) {
    permissionsInStore = [...new Set([...permissions, ...(await loadStorePermissions(req.account.id, storeId))])].sort();
  }
  res.json({ data: { account: toDto(req.account), roles, permissions, permissionsInStore } });
}));

router.post('/change-password', authenticate, wrap(async (req, res) => {
  const body = parse(schemas.changePassword, req.body);
  const { rows } = await pool.query('SELECT password_hash FROM accounts WHERE id = $1', [req.account.id]);
  const ok = await bcrypt.compare(body.currentPassword, rows[0].password_hash);
  if (!ok) {
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', { currentPassword: 'Mật khẩu hiện tại không đúng' });
  }
  const hash = await bcrypt.hash(body.newPassword, 10);
  await pool.query('UPDATE accounts SET password_hash = $1 WHERE id = $2', [hash, req.account.id]);
  res.json({ data: { changed: true } });
}));

module.exports = router;
