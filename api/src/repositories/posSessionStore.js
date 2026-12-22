const redis = require('../utils/redis');

const TTL_SECONDS = 24 * 60 * 60;
const keyOf = (storeId, accountId) => `pos:session:${storeId}:${accountId}`;

async function read(storeId, accountId) {
  const raw = await redis.run((c) => c.get(keyOf(storeId, accountId)));
  return raw ? JSON.parse(raw) : null;
}

async function write(storeId, accountId, session) {
  await redis.run((c) => c.set(keyOf(storeId, accountId), JSON.stringify(session), { EX: TTL_SECONDS }));
}

module.exports = { read, write };
