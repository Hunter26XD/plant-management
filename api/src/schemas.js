const { z } = require('zod');
const { HttpError } = require('./errors');
const { idNumber, pageNumber } = require('./ids');

const email = z
  .string({ required_error: 'Email là bắt buộc' })
  .trim()
  .toLowerCase()
  .email('Email không hợp lệ')
  .max(255, 'Email tối đa 255 ký tự');

const password = z
  .string({ required_error: 'Mật khẩu là bắt buộc' })
  .min(8, 'Mật khẩu tối thiểu 8 ký tự')
  // bcrypt chỉ dùng 72 byte đầu; chữ có dấu chiếm nhiều byte nên tính theo byte, tránh cắt mật khẩu âm thầm
  .refine((v) => Buffer.byteLength(v, 'utf8') <= 72, 'Mật khẩu quá dài (tối đa 72 byte, chữ có dấu chiếm nhiều byte hơn)');

const fullName = z
  .string({ required_error: 'Họ tên là bắt buộc' })
  .trim()
  .min(1, 'Họ tên là bắt buộc')
  .max(100, 'Họ tên tối đa 100 ký tự');

const statuses = ['active', 'locked', 'disabled'];

const roleName = z
  .string({ required_error: 'Tên vai trò là bắt buộc' })
  .trim()
  .regex(/^[a-z][a-z0-9_]{2,49}$/, 'Tên gồm 3 đến 50 ký tự: chữ thường, số, dấu gạch dưới, bắt đầu bằng chữ cái');
const roleDescription = z.string().trim().max(255, 'Mô tả tối đa 255 ký tự');
const optionalId = z.preprocess(
  (v) => (v === '' || v === null ? undefined : v),
  idNumber().optional()
);

const schemas = {
  register: z.object({ email, password, fullName }),
  createAccount: z.object({ email, password, fullName }),
  login: z.object({
    email: z.string({ required_error: 'Email là bắt buộc' }).trim().toLowerCase().min(1, 'Email là bắt buộc'),
    password: z.string({ required_error: 'Mật khẩu là bắt buộc' }).min(1, 'Mật khẩu là bắt buộc'),
  }),
  changePassword: z.object({
    currentPassword: z.string({ required_error: 'Nhập mật khẩu hiện tại' }).min(1, 'Nhập mật khẩu hiện tại'),
    newPassword: password,
  }),
  updateAccount: z
    .object({ email: email.optional(), fullName: fullName.optional() })
    .refine((o) => Object.keys(o).length > 0, { message: 'Cần ít nhất một trường để cập nhật' }),
  status: z.object({
    status: z.enum(statuses, { errorMap: () => ({ message: 'Trạng thái không hợp lệ' }) }),
  }),
  listQuery: z.object({
    page: pageNumber,
    pageSize: z.coerce.number().int().min(1).max(100).default(20),
    q: z.string().trim().max(100).optional(),
    status: z.enum(statuses).optional(),
  }),
  assignRole: z.object({
    roleId: idNumber('Chọn role'),
    storeId: optionalId,
  }),
  createRole: z.object({
    name: roleName,
    scope: z.enum(['platform', 'store'], { errorMap: () => ({ message: 'Phạm vi phải là platform hoặc store' }) }),
    description: roleDescription.optional(),
  }),
  updateRole: z
    .object({ name: roleName.optional(), description: roleDescription.optional() })
    .refine((o) => Object.keys(o).length > 0, { message: 'Cần ít nhất một trường để cập nhật' }),
  setPermissions: z.object({
    permissionIds: z
      .array(idNumber(), {
        required_error: 'Thiếu danh sách quyền',
        invalid_type_error: 'Danh sách quyền không hợp lệ',
      })
      .max(500, 'Quá nhiều quyền'),
  }),
  id: idNumber(),
};

function parse(schema, data) {
  const result = schema.safeParse(data);
  if (!result.success) {
    const details = {};
    for (const issue of result.error.issues) {
      const key = issue.path.join('.') || '_';
      if (!details[key]) details[key] = issue.message;
    }
    throw new HttpError(400, 'VALIDATION_ERROR', 'Dữ liệu không hợp lệ', details);
  }
  return result.data;
}

module.exports = { schemas, parse };
