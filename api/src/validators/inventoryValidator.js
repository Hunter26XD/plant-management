const { z, optText, money } = require('../crud');
const { idNumber, pageNumber } = require('../ids');

const itemId = z.preprocess(
  (value) => (value === '' || value === undefined ? null : value),
  idNumber('Mã mặt hàng không hợp lệ').nullable()
);

const lineSchema = z
  .object({
    variantId: itemId,
    accessoryId: itemId,
    quantity: z.coerce
      .number({ invalid_type_error: 'Số lượng không hợp lệ' })
      .int('Số lượng phải là số nguyên')
      .min(1, 'Số lượng tối thiểu là 1')
      .max(1e6, 'Số lượng quá lớn'),
    unitCost: money('Giá nhập'),
  })
  .refine((line) => (line.variantId != null) !== (line.accessoryId != null), {
    message: 'Chọn đúng một mục: cây (biến thể) hoặc phụ kiện',
    path: ['variantId'],
  });

const itemsSchema = z
  .array(lineSchema, {
    required_error: 'Cần ít nhất một mặt hàng',
    invalid_type_error: 'Danh sách hàng không hợp lệ',
  })
  .min(1, 'Cần ít nhất một mặt hàng')
  .max(200, 'Tối đa 200 dòng');

const createReceiptSchema = z.object({
  code: z.preprocess(
    (value) => (value === '' ? undefined : value),
    z.string().trim()
      .regex(/^[A-Za-z0-9_-]{3,30}$/, 'Mã phiếu gồm 3 đến 30 ký tự: chữ, số, gạch ngang, gạch dưới')
      .optional()
  ),
  supplier: optText('Nhà cung cấp', 150),
  note: optText('Ghi chú', 500),
  items: itemsSchema,
});

const updateReceiptSchema = createReceiptSchema
  .omit({ code: true })
  .partial()
  .refine((value) => Object.keys(value).length > 0, {
    message: 'Cần ít nhất một trường để cập nhật',
  });

const inventoryListQuerySchema = z.object({
  page: pageNumber,
  pageSize: z.coerce.number().int().min(1).max(100).default(20),
  q: z.string().trim().max(100).optional(),
  status: z.enum(['draft', 'confirmed']).optional(),
  type: z.enum(['variant', 'accessory']).optional(),
});

module.exports = {
  createReceiptSchema,
  updateReceiptSchema,
  inventoryListQuerySchema,
};
