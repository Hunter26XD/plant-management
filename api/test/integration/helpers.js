const { spawn } = require('child_process');
const { readFileSync, readdirSync } = require('fs');
const path = require('path');
const { Client } = require('pg');
const { createClient } = require('redis');

const DATABASE_URL = process.env.TEST_DATABASE_URL;
const REDIS_URL = process.env.TEST_REDIS_URL || 'redis://localhost:6379/15';
const PORT = process.env.TEST_PORT || 3999;
const BASE = `http://localhost:${PORT}/api/v1`;
const PASSWORD = 'MatKhau123';
const API_DIR = path.join(__dirname, '..', '..');
const DB_DIR = path.join(API_DIR, '..', 'db');

// Tự lấy mọi migration theo số thứ tự, thêm file mới không phải sửa test
const migrations = readdirSync(path.join(DB_DIR, 'migrations'))
  .filter((file) => file.endsWith('.sql'))
  .sort()
  .map((file) => `migrations/${file}`);

// Test xóa sạch database, nên chỉ chấp nhận tên kết thúc bằng _test.
if (!DATABASE_URL || !new URL(DATABASE_URL).pathname.endsWith('_test')) {
  throw new Error('Đặt TEST_DATABASE_URL trỏ tới database có tên kết thúc bằng _test');
}

async function startApp() {
  const db = new Client({ connectionString: DATABASE_URL });
  await db.connect();
  await db.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public');
  for (const file of ['schema.sql', 'seed.sql', ...migrations]) {
    await db.query(readFileSync(path.join(DB_DIR, file), 'utf8'));
  }
  const redis = createClient({ url: REDIS_URL });
  await redis.connect();
  await redis.flushDb();

  const env = { ...process.env, DATABASE_URL, REDIS_URL, PORT, JWT_SECRET: 'test_secret_0123456789_0123456789' };
  const server = spawn('node', ['src/index.js'], { cwd: API_DIR, env, stdio: 'ignore' });
  for (let i = 0; ; i += 1) {
    try { if ((await fetch(`${BASE}/health`)).ok) break; } catch { /* chưa sẵn sàng */ }
    if (i > 50) throw new Error('API không khởi động được');
    await new Promise((r) => setTimeout(r, 100));
  }
  const stop = async () => { server.kill(); await redis.quit(); await db.end(); };
  return { db, stop };
}

async function request(method, url, { token, storeId, body } = {}) {
  const res = await fetch(BASE + url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token && { Authorization: `Bearer ${token}` }),
      ...(storeId && { 'X-Store-Id': String(storeId) }),
    },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, ...(await res.json()) };
}

// Tạo tài khoản có một vai trò tại cửa hàng, trả về hàm gọi API của tài khoản đó.
async function userWithRole(db, role, storeId) {
  const email = `${role}.${Math.random().toString(36).slice(2)}@test.local`;
  await request('POST', '/auth/register', { body: { email, password: PASSWORD, fullName: 'Test User' } });
  await db.query(`INSERT INTO account_roles(account_id, role_id, store_id)
    SELECT a.id, r.id, $3 FROM accounts a, roles r WHERE a.email = $1 AND r.name = $2`, [email, role, storeId]);
  const { data } = await request('POST', '/auth/login', { body: { email, password: PASSWORD } });
  const token = data.token || data.accessToken;
  return (method, url, body) => request(method, url, { token, storeId, body });
}

async function createStore(db, name = 'Cửa hàng test') {
  return (await db.query('INSERT INTO stores(name) VALUES ($1) RETURNING id', [name])).rows[0].id;
}

async function createProduct(db, storeId, quantity) {
  const { rows } = await db.query(
    'INSERT INTO accessories(store_id, name, price) VALUES ($1, $2, 500) RETURNING id',
    [storeId, `Phụ kiện ${Math.random()}`]);
  const id = Number(rows[0].id);
  await db.query('INSERT INTO stock_levels(store_id, accessory_id, quantity) VALUES ($1,$2,$3)', [storeId, id, quantity]);
  if (quantity > 0) {
    await db.query(
      `INSERT INTO stock_movements(store_id, accessory_id, delta, reason) VALUES ($1,$2,$3,'opening')`,
      [storeId, id, quantity]);
  }
  return id;
}

async function stockOf(db, storeId, accessoryId) {
  const { rows } = await db.query(
    'SELECT quantity FROM stock_levels WHERE store_id=$1 AND accessory_id=$2', [storeId, accessoryId]);
  return Number(rows[0].quantity);
}

// Đưa hàng vào giỏ của phiên hiện tại, trả về body để thanh toán.
async function fillCart(api, itemId, quantity) {
  const { data: current } = await api('GET', '/sales/session');
  const fresh = current.status === 'completed'
    ? (await api('DELETE', '/sales/session', { sessionId: current.sessionId })).data : current;
  const { data } = await api('PUT', '/sales/session', {
    sessionId: fresh.sessionId, version: fresh.version, paymentMethod: 'cash',
    items: [{ itemType: 'accessory', itemId, quantity }],
  });
  return { sessionId: data.sessionId, version: data.version };
}

module.exports = { startApp, userWithRole, createStore, createProduct, stockOf, fillCart };
