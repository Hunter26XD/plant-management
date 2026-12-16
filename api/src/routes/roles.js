const router = require('express').Router();
const pool = require('../db');
const { wrap } = require('../errors');
const { authenticate, can } = require('../middleware');

router.get('/', authenticate, can('role:read'), wrap(async (req, res) => {
  const { rows } = await pool.query('SELECT id, name, scope, description FROM roles ORDER BY id');
  res.json({ data: rows });
}));

module.exports = router;
