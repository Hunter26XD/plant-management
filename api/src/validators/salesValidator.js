const { z } = require('../crud');
const { idNumber } = require('../ids');

const item = z.object({
  itemType: z.enum(['variant', 'accessory']),
  itemId: idNumber('Mã mặt hàng không hợp lệ'),
  quantity: z.coerce.number().int().min(1).max(100000),
}).strict();
const sessionId = z.string().uuid();
const version = z.number().int().min(1);

const updateSessionSchema = z.object({
  sessionId, version,
  paymentMethod: z.enum(['cash', 'card', 'transfer']),
  items: z.array(item).max(100),
}).strict();
const checkoutSchema = z.object({ sessionId, version }).strict();
const resetSessionSchema = z.object({ sessionId }).strict();

const salesQuerySchema = z.object({ q: z.string().trim().max(100).optional() });

module.exports = { updateSessionSchema, checkoutSchema, resetSessionSchema, salesQuerySchema };
