// Đọc và kiểm tra mã (id), số trang. Cột id trong database là BIGINT; ta giới hạn ở 1e15 để luôn
// là số nguyên an toàn trong JavaScript và không bao giờ tràn kiểu BIGINT của PostgreSQL.
const { z } = require('zod');

const MAX_ID = 1e15;

// Dùng trong zod (body, query)
const idNumber = (msg = 'Mã không hợp lệ') =>
  z.coerce.number({ invalid_type_error: msg }).int(msg).positive(msg).max(MAX_ID, msg);
const pageNumber = z.coerce.number().int().min(1).max(1e6).default(1);

// Dùng cho đường dẫn, header, query thô: chỉ nhận chuỗi số thập phân (không nhận 1e3, 0x10, 1.5, -1)
function parseId(raw) {
  if (typeof raw === 'number') return Number.isSafeInteger(raw) && raw > 0 && raw <= MAX_ID ? raw : null;
  return typeof raw === 'string' && /^[1-9]\d{0,14}$/.test(raw) ? Number(raw) : null;
}

module.exports = { MAX_ID, idNumber, pageNumber, parseId };
