const { Pool, types } = require('pg');
const config = require('./config');

// BIGINT (int8) mặc định trả về chuỗi, đổi sang số cho tiện dùng
types.setTypeParser(20, (v) => Number(v));

const pool = new Pool({ connectionString: config.databaseUrl });
// Kết nối nhàn rỗi bị đứt (ví dụ database khởi động lại) không được làm sập tiến trình
pool.on('error', (err) => console.error('Lỗi kết nối PostgreSQL:', err.message));

module.exports = pool;
