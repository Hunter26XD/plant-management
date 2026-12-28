const path = require('path');
const express = require('express');
const cors = require('cors');
const config = require('./config');
const pool = require('./db');
const { notFound, errorHandler } = require('./errors');

const app = express();
app.disable('x-powered-by');
// Giao diện được API phục vụ cùng nguồn nên không cần CORS. Chỉ bật khi chạy giao diện ở địa chỉ khác.
if (config.corsOrigin) app.use(cors({ origin: config.corsOrigin.split(',').map((s) => s.trim()) }));
app.use(express.json({ limit: '100kb' }));

app.get('/api/v1/health', (req, res) => res.json({ data: { ok: true } }));
app.use('/api/v1/auth', require('./routes/auth'));
app.use('/api/v1/accounts', require('./routes/accounts'));
app.use('/api/v1/roles', require('./routes/roles'));
app.use('/api/v1/permissions', require('./routes/permissions'));
app.use('/api/v1/stores', require('./routes/stores'));
app.use('/api/v1/categories', require('./routes/categories'));
app.use('/api/v1/plants', require('./routes/plants'));
app.use('/api/v1/accessories', require('./routes/accessories'));
app.use('/api/v1/inventory', require('./routes/inventory'));
app.use('/api/v1/sales', require('./routes/sales'));
const pricing = require('./routes/pricing');
app.use('/api/v1/pricing-rules', pricing.rules);
app.use('/api/v1/pricing', pricing.pricing);
app.use('/api', notFound);

// Phục vụ giao diện đã build (ui/dist). Chạy "npm run build" trong thư mục ui trước
app.use(express.static(path.join(__dirname, '..', '..', 'ui', 'dist')));

app.use(errorHandler);

pool
  .query('SELECT 1')
  .then(() => app.listen(config.port, () => console.log(`Chạy tại http://localhost:${config.port}`)))
  .catch((e) => {
    console.error('Không kết nối được PostgreSQL:', e.message);
    process.exit(1);
  });
