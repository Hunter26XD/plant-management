// Dùng: npm run create-admin -- admin@example.com MatKhau123 "Tên hiển thị"
const bcrypt = require('bcryptjs');
const pool = require('../src/db');

async function main() {
  const [email, password, fullName = 'Platform Admin'] = process.argv.slice(2);
  if (!email || !password || password.length < 8) {
    console.error('Dùng: npm run create-admin -- <email> <mật khẩu từ 8 ký tự> ["Họ tên"]');
    process.exit(1);
  }
  const hash = await bcrypt.hash(password, 10);
  await pool.query(
    `INSERT INTO accounts (email, password_hash, full_name) VALUES (lower($1), $2, $3)
     ON CONFLICT ((lower(email))) DO NOTHING`,
    [email, hash, fullName]
  );
  const res = await pool.query(
    `INSERT INTO account_roles (account_id, role_id)
     SELECT a.id, r.id FROM accounts a, roles r
      WHERE lower(a.email) = lower($1) AND r.name = 'platform_admin'
     ON CONFLICT DO NOTHING`,
    [email]
  );
  console.log(res.rowCount ? 'Đã tạo admin.' : 'Tài khoản đã tồn tại và đã là admin (mật khẩu không đổi).');
  await pool.end();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
