-- Module bán lẻ tại quầy (Retail POS). Chạy sau 004_inventory.sql.
-- Chạy được nhiều lần.
BEGIN;

CREATE SEQUENCE IF NOT EXISTS sales_order_seq;

CREATE TABLE IF NOT EXISTS sales_orders (
  id              BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id        BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  code            VARCHAR(30) NOT NULL,
  idempotency_key VARCHAR(80) NOT NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'completed'
                  CHECK (status IN ('completed', 'cancelled')),
  payment_method  VARCHAR(20) NOT NULL
                  CHECK (payment_method IN ('cash', 'card', 'transfer')),
  total_amount    BIGINT NOT NULL CHECK (total_amount >= 0),
  paid_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_by      BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  cancelled_by    BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  cancelled_at    TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS sales_orders_store_code_uq
  ON sales_orders (store_id, lower(code));
CREATE UNIQUE INDEX IF NOT EXISTS sales_orders_idempotency_uq
  ON sales_orders (store_id, idempotency_key);
CREATE INDEX IF NOT EXISTS sales_orders_store_created_idx
  ON sales_orders (store_id, created_at DESC);

CREATE TABLE IF NOT EXISTS sales_order_items (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_id     BIGINT NOT NULL REFERENCES sales_orders(id) ON DELETE CASCADE,
  item_type    VARCHAR(20) NOT NULL CHECK (item_type IN ('variant', 'accessory')),
  item_id      BIGINT NOT NULL,
  item_name    VARCHAR(255) NOT NULL,
  sku          VARCHAR(50),
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  unit_price   BIGINT NOT NULL CHECK (unit_price >= 0),
  line_total   BIGINT NOT NULL CHECK (line_total >= 0)
);
CREATE INDEX IF NOT EXISTS sales_order_items_order_idx ON sales_order_items (order_id);

INSERT INTO permissions (code, description) VALUES
  ('sales:read', 'Xem sản phẩm và thông tin bán hàng tại cửa hàng'),
  ('sales:create', 'Tạo đơn bán lẻ'),
  ('sales:checkout', 'Xác nhận thanh toán đơn bán lẻ'),
  ('sales:cancel', 'Hủy đơn bán lẻ và hoàn lại tồn kho')
ON CONFLICT (code) DO NOTHING;

-- Quản trị nền tảng có toàn bộ quyền.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'platform_admin' AND p.code LIKE 'sales:%'
ON CONFLICT DO NOTHING;

-- Chủ cửa hàng và quản lý: xem, bán, thanh toán, hủy và xem toàn bộ đơn.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN ('sales:read', 'sales:create', 'sales:checkout', 'sales:cancel')
WHERE r.name IN ('store_owner', 'store_manager')
ON CONFLICT DO NOTHING;

-- Nhân viên bán hàng: được xem sản phẩm, tạo đơn và thanh toán.
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM roles r
JOIN permissions p ON p.code IN ('sales:read', 'sales:create', 'sales:checkout')
WHERE r.name = 'sales_staff'
ON CONFLICT DO NOTHING;

COMMIT;
