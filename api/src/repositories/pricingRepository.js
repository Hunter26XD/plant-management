const pool = require('../db');

const COLUMNS = `id, type, params, priority,
  effective_from AS "effectiveFrom", effective_to AS "effectiveTo"`;

const IS_ACTIVE = 'effective_from <= now() AND (effective_to IS NULL OR effective_to > now())';

async function listRules() {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS}, ${IS_ACTIVE} AS active FROM pricing_rules ORDER BY type, effective_from DESC`);
  return rows;
}

async function listActiveRules() {
  const { rows } = await pool.query(
    `SELECT type, params, priority FROM pricing_rules WHERE ${IS_ACTIVE} ORDER BY priority, id`);
  return rows;
}

// Khóa theo loại rule để hai người không tạo phiên bản cùng lúc
async function lockType(client, type) {
  await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`pricing:${type}`]);
}

async function resolveStartTime(client, effectiveFrom) {
  const { rows } = await client.query(
    `SELECT COALESCE($1::timestamptz, clock_timestamp()) AS start,
            $1::timestamptz < now() - interval '1 minute' AS "isPast"`,
    [effectiveFrom ?? null]);
  return rows[0];
}

async function findOpenRule(client, type, start) {
  const { rows } = await client.query(
    `SELECT id, effective_from >= $2 AS "startsLater"
     FROM pricing_rules WHERE type = $1 AND effective_to IS NULL`,
    [type, start]);
  return rows[0];
}

async function closeRule(client, id, end) {
  await client.query('UPDATE pricing_rules SET effective_to = $2 WHERE id = $1', [id, end]);
}

async function insertRule(client, { type, params, priority }, start, accountId) {
  const { rows } = await client.query(
    `INSERT INTO pricing_rules (type, params, priority, effective_from, created_by)
     VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
    [type, JSON.stringify(params), priority, start, accountId]);
  return rows[0];
}

module.exports = {
  listRules, listActiveRules, lockType, resolveStartTime, findOpenRule, closeRule, insertRule,
};
