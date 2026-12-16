const { Pool, types } = require('pg');
const config = require('./config');

// BIGINT (int8) mặc định trả về chuỗi, đổi sang số cho tiện dùng
types.setTypeParser(20, (v) => Number(v));

module.exports = new Pool({ connectionString: config.databaseUrl });
