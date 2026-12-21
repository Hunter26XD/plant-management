class HttpError extends Error {
  constructor(status, code, message, details) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

const wrap = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function notFound(req, res) {
  res.status(404).json({ error: { code: 'NOT_FOUND', message: 'Không tìm thấy đường dẫn' } });
}

function errorHandler(err, req, res, next) {
  if (err instanceof HttpError) {
    const error = { code: err.code, message: err.message };
    if (err.details) error.details = err.details;
    return res.status(err.status).json({ error });
  }
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'JSON không hợp lệ' } });
  }
  // Lỗi dữ liệu từ PostgreSQL mà code chưa chặn trước: trả lỗi cho người gọi chứ không phải 500
  if (typeof err.code === 'string') {
    if (/^22/.test(err.code) || ['23502', '23514'].includes(err.code)) {
      return res.status(400).json({ error: { code: 'VALIDATION_ERROR', message: 'Dữ liệu không hợp lệ' } });
    }
    if (err.code === '23505') {
      return res.status(409).json({ error: { code: 'CONFLICT', message: 'Dữ liệu đã tồn tại' } });
    }
    if (err.code === '23503') {
      return res.status(409).json({ error: { code: 'CONFLICT', message: 'Dữ liệu đang liên kết với bản ghi khác' } });
    }
  }
  console.error(err);
  res.status(500).json({ error: { code: 'INTERNAL_ERROR', message: 'Lỗi hệ thống' } });
}

module.exports = { HttpError, wrap, notFound, errorHandler };
