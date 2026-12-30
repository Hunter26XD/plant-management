const { z } = require('zod');
const { HttpError } = require('../errors');

const id = z.number().int().positive();
const itemKeyOf = (line) => `${line.itemType}:${line.itemId}`;

const createSchema = z.object({
  toStoreId: id,
  lines: z.array(z.object({
    itemType: z.enum(['variant', 'accessory']),
    itemId: id,
    quantity: z.number().int().min(1).max(1_000_000),
  })).min(1).max(100)
    .refine((lines) => new Set(lines.map(itemKeyOf)).size === lines.length, 'Mặt hàng bị trùng'),
});

const receiveSchema = z.object({
  lines: z.array(z.object({
    lineId: id,
    receivedQuantity: z.number().int().min(0).max(1_000_000),
    reason: z.string().trim().max(500).optional(),
  })).min(1)
    .refine((lines) => new Set(lines.map((l) => l.lineId)).size === lines.length, 'Dòng bị trùng'),
});

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;

  const issue = result.error.issues[0];
  const field = issue.path.join('.') || 'body';
  throw new HttpError(400, 'VALIDATION_ERROR', `Dữ liệu không hợp lệ (${field}): ${issue.message}`);
}

module.exports = {
  validateCreate: (body) => parse(createSchema, body),
  validateReceive: (body) => parse(receiveSchema, body),
};
