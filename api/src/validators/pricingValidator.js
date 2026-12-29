const { z } = require('zod');
const { HttpError } = require('../errors');

const percent = z.number().min(0).max(100);

const tier = z.object({
  minQty: z.number().int().positive(),
  percentOff: percent,
});

function hasUniqueMinQty(tiers) {
  return new Set(tiers.map((t) => t.minQty)).size === tiers.length;
}

const paramsByType = {
  WHOLESALE_TIER: z.object({
    tiers: z.array(tier).min(1).refine(hasUniqueMinQty, 'Các mốc số lượng không được trùng'),
  }).strict(),
  CATEGORY_DISCOUNT: z.object({
    categories: z.array(z.string().trim().min(1)).min(1),
    percentOff: percent,
  }).strict(),
  VAT: z.object({ percent }).strict(),
};

const ruleSchema = z.object({
  type: z.enum(Object.keys(paramsByType)),
  params: z.unknown(),
  priority: z.number().int().min(0).max(1000),
  effectiveFrom: z.string().datetime({ offset: true }).optional(),
});

const quoteSchema = z.object({
  unitPrice: z.number().int().min(0).max(1_000_000_000),
  qty: z.number().int().min(1).max(100_000),
  customerType: z.enum(['RETAIL', 'WHOLESALE']),
  category: z.string().trim().max(100).default(''),
});

function parse(schema, value) {
  const result = schema.safeParse(value);
  if (result.success) return result.data;

  const issue = result.error.issues[0];
  const field = issue.path.join('.') || 'body';
  throw new HttpError(400, 'VALIDATION_ERROR', `Dữ liệu không hợp lệ (${field}): ${issue.message}`);
}

function validateRule(body) {
  const rule = parse(ruleSchema, body);
  return { ...rule, params: parse(paramsByType[rule.type], rule.params) };
}

const validateQuote = (body) => parse(quoteSchema, body);

module.exports = { validateRule, validateQuote };
