const { z } = require('../crud');
const { idNumber } = require('../ids');

const checkoutSchema = z.object({
  idempotencyKey: z.string().trim().min(8).max(80),
  paymentMethod: z.enum(['cash', 'card', 'transfer']),
  items: z.array(z.object({
    itemType: z.enum(['variant', 'accessory']),
    itemId: idNumber('Mã mặt hàng không hợp lệ'),
    quantity: z.coerce.number().int().min(1).max(100000),
  }).strict()).min(1).max(100),
}).strict();

const salesQuerySchema = z.object({ q: z.string().trim().max(100).optional() });

module.exports = { checkoutSchema, salesQuerySchema };
