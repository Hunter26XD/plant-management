const { createClient } = require('redis');
const config = require('../config');
const { HttpError } = require('../errors');

// Mất kết nối thì báo lỗi ngay, không xếp hàng lệnh chờ Redis sống lại.
const client = createClient({ url: config.redisUrl, disableOfflineQueue: true });
client.on('error', (e) => console.error('Redis:', e.message));
client.connect().catch(() => {});

async function run(command) {
  try {
    return await command(client);
  } catch {
    throw new HttpError(503, 'SESSION_UNAVAILABLE', 'Không truy cập được phiên bán hàng, vui lòng thử lại');
  }
}

module.exports = { run };
