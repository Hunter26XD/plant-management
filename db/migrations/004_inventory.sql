-- Nâng cấp database cho module nhập kho chi nhánh. Cần chạy sau 003. Chạy được nhiều lần.
-- Dùng: psql -U postgres -d rbac -v ON_ERROR_STOP=1 -f db/migrations/004_inventory.sql
BEGIN;

-- Nhập kho: phiếu nhập (nháp rồi đã nhập kho), các dòng hàng của phiếu và tồn kho theo cửa hàng hoặc chi nhánh
CREATE SEQUENCE IF NOT EXISTS stock_receipt_seq;

CREATE TABLE IF NOT EXISTS stock_receipts (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id     BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  code         VARCHAR(30) NOT NULL,
  supplier     VARCHAR(150),
  note         TEXT,
  status       VARCHAR(20) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'confirmed')),
  created_by   BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  confirmed_by BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  confirmed_at TIMESTAMPTZ,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_receipts_store_code_uq ON stock_receipts (store_id, lower(code));
CREATE INDEX IF NOT EXISTS stock_receipts_store_status_idx ON stock_receipts (store_id, status);

-- Mỗi dòng là một biến thể của cây HOẶC một phụ kiện (đúng một trong hai)
CREATE TABLE IF NOT EXISTS stock_receipt_items (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receipt_id   BIGINT NOT NULL REFERENCES stock_receipts(id) ON DELETE CASCADE,
  variant_id   BIGINT REFERENCES plant_variants(id) ON DELETE RESTRICT,
  accessory_id BIGINT REFERENCES accessories(id) ON DELETE RESTRICT,
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost    BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  CONSTRAINT stock_receipt_items_one_item CHECK ((variant_id IS NOT NULL) <> (accessory_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS stock_receipt_items_receipt_idx ON stock_receipt_items (receipt_id);
CREATE UNIQUE INDEX IF NOT EXISTS stock_receipt_items_variant_uq ON stock_receipt_items (receipt_id, variant_id) WHERE variant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS stock_receipt_items_accessory_uq ON stock_receipt_items (receipt_id, accessory_id) WHERE accessory_id IS NOT NULL;

CREATE TABLE IF NOT EXISTS stock_levels (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id     BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  variant_id   BIGINT REFERENCES plant_variants(id) ON DELETE RESTRICT,
  accessory_id BIGINT REFERENCES accessories(id) ON DELETE RESTRICT,
  quantity     BIGINT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_levels_one_item CHECK ((variant_id IS NOT NULL) <> (accessory_id IS NOT NULL))
);
CREATE UNIQUE INDEX IF NOT EXISTS stock_levels_variant_uq ON stock_levels (store_id, variant_id) WHERE variant_id IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS stock_levels_accessory_uq ON stock_levels (store_id, accessory_id) WHERE accessory_id IS NOT NULL;

DROP TRIGGER IF EXISTS stock_receipts_set_updated_at ON stock_receipts;
CREATE TRIGGER stock_receipts_set_updated_at
  BEFORE UPDATE ON stock_receipts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Quyền mới: xác nhận phiếu nhập (tách khỏi quyền tạo phiếu inventory:import)
INSERT INTO permissions (code, description) VALUES
  ('inventory:confirm', 'Xác nhận phiếu nhập kho (cộng vào tồn kho)')
ON CONFLICT (code) DO NOTHING;

-- platform_admin luôn có mọi quyền
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.name = 'platform_admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM (VALUES ('store_owner', 'inventory:confirm'), ('store_manager', 'inventory:confirm')) AS m(role_name, code)
JOIN roles r ON r.name = m.role_name
JOIN permissions p ON p.code = m.code
ON CONFLICT DO NOTHING;

COMMIT;
