const express = require('express');
const pool = require('../db');
const { route } = require('../route');
const { HttpError } = require('../errors');
const { authenticate, can, inStore } = require('../middleware');
const { transaction } = require('../utils/transaction');
const { calculatePrice } = require('../pricing/calculatePrice');
const schemas = require('../pricing/schemas');

const COLUMNS = `id, type, params, priority, effective_from AS "effectiveFrom", effective_to AS "effectiveTo"`;

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;
  const issue = result.error.issues[0];
  const field = issue.path.join('.') || 'body';
  throw new HttpError(400, 'VALIDATION_ERROR', `Dữ liệu không hợp lệ (${field}): ${issue.message}`);
}

const rules = express.Router();
rules.use(authenticate);

rules.get('/', inStore('sales:read'), route(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${COLUMNS}, effective_from <= now() AND (effective_to IS NULL OR effective_to > now()) AS active
     FROM pricing_rules ORDER BY type, effective_from DESC`);
  res.json({ data: rows });
}));

// Tạo phiên bản mới và đóng bản cũ, không sửa params của bản đang chạy
rules.post('/', can('pricing:manage'), route(async (req, res) => {
  const body = parse(schemas.createRule, req.body);
  const params = parse(schemas.paramsByType[body.type], body.params);
  const rule = await transaction(async (client) => {
    await client.query('SELECT pg_advisory_xact_lock(hashtext($1))', [`pricing:${body.type}`]);
    const { rows: [time] } = await client.query(
      `SELECT COALESCE($1::timestamptz, clock_timestamp()) AS start,
              $1::timestamptz < now() - interval '1 minute' AS past`,
      [body.effectiveFrom ?? null]);
    if (time.past) throw new HttpError(400, 'VALIDATION_ERROR', 'Thời điểm hiệu lực không được ở quá khứ');
    const { rows: [open] } = await client.query(
      'SELECT id, effective_from >= $2 AS later FROM pricing_rules WHERE type = $1 AND effective_to IS NULL',
      [body.type, time.start]);
    if (open?.later) {
      throw new HttpError(409, 'CONFLICT', 'Đã có phiên bản hẹn giờ muộn hơn, hãy chọn thời điểm sau nó');
    }
    if (open) await client.query('UPDATE pricing_rules SET effective_to = $2 WHERE id = $1', [open.id, time.start]);
    const { rows } = await client.query(
      `INSERT INTO pricing_rules (type, params, priority, effective_from, created_by)
       VALUES ($1, $2, $3, $4, $5) RETURNING ${COLUMNS}`,
      [body.type, JSON.stringify(params), body.priority, time.start, req.account.id]);
    return rows[0];
  });
  res.status(201).json({ data: rule });
}));

const pricing = express.Router();
pricing.use(authenticate);

pricing.post('/quote', inStore('sales:read'), route(async (req, res) => {
  const input = parse(schemas.quote, req.body);
  const { rows } = await pool.query(
    `SELECT type, params, priority FROM pricing_rules
     WHERE effective_from <= now() AND (effective_to IS NULL OR effective_to > now())
     ORDER BY priority, id`);
  res.json({ data: calculatePrice(input, rows) });
}));

module.exports = { rules, pricing };
