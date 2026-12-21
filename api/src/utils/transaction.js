const pool = require('../db');

// Mỗi nghiệp vụ dùng transaction sẽ mượn một client và luôn trả client về pool.
async function transaction(callback) {
  const client = await pool.connect();

  try {
    await client.query('BEGIN');
    const result = await callback(client);
    await client.query('COMMIT');
    return result;
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

module.exports = { transaction };
