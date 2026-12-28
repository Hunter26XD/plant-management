const { z } = require('zod');

const percent = z.number().min(0).max(100);
const paramsByType = {
  WHOLESALE_TIER: z.object({
    tiers: z.array(z.object({ minQty: z.number().int().positive(), percentOff: percent })).min(1)
      .refine((t) => new Set(t.map((x) => x.minQty)).size === t.length, 'Các mốc số lượng không được trùng'),
  }).strict(),
  CATEGORY_DISCOUNT: z.object({ categories: z.array(z.string().trim().min(1)).min(1), percentOff: percent }).strict(),
  VAT: z.object({ percent }).strict(),
};

const createRule = z.object({
  type: z.enum(Object.keys(paramsByType)),
  params: z.unknown(),
  priority: z.number().int().min(0).max(1000),
  effectiveFrom: z.string().datetime({ offset: true }).optional(),
});

const quote = z.object({
  unitPrice: z.number().int().min(0).max(1_000_000_000),
  qty: z.number().int().min(1).max(100_000),
  customerType: z.enum(['RETAIL', 'WHOLESALE']),
  category: z.string().trim().max(100).default(''),
});

module.exports = { paramsByType, createRule, quote };
