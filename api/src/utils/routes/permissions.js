const router = require('express').Router();
const pool = require('../db');
const { wrap } = require('../errors');
const { authenticate, can } = require('../middleware');

// Danh sách toàn bộ quyền của hệ thống (chỉ đọc: quyền gắn với mã trong code nên không tạo từ giao diện)
router.get('/', authenticate, can('permission:read'), wrap(async (req, res) => {
  const { rows } = await pool.query(
    `SELECT id, code, description, split_part(code, ':', 1) AS resource, split_part(code, ':', 2) AS action
       FROM permissions ORDER BY code`
  );
  res.json({ data: rows });
}));

module.exports = router;
