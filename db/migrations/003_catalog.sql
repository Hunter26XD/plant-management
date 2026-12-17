-- Nâng cấp database cho module cửa hàng, chi nhánh, danh mục, cây, biến thể, phụ kiện.
-- Cần chạy sau 002. Chạy được nhiều lần.
-- Dùng: psql -U postgres -d rbac -v ON_ERROR_STOP=1 -f db/migrations/003_catalog.sql
BEGIN;

-- Cửa hàng và chi nhánh dùng chung bảng stores
ALTER TABLE stores ADD COLUMN IF NOT EXISTS phone VARCHAR(30);
ALTER TABLE stores ADD COLUMN IF NOT EXISTS parent_id BIGINT REFERENCES stores(id) ON DELETE RESTRICT;
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'stores_parent_not_self') THEN
    ALTER TABLE stores ADD CONSTRAINT stores_parent_not_self CHECK (parent_id IS NULL OR parent_id <> id);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS stores_parent_idx ON stores (parent_id);

CREATE TABLE IF NOT EXISTS categories (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id    BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS categories_store_name_uq ON categories (store_id, lower(name));

CREATE TABLE IF NOT EXISTS plants (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id    BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  category_id BIGINT REFERENCES categories(id) ON DELETE RESTRICT,
  name        VARCHAR(150) NOT NULL,
  description TEXT,
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS plants_store_name_uq ON plants (store_id, lower(name));
CREATE INDEX IF NOT EXISTS plants_category_idx ON plants (category_id);

-- Biến thể của cây: cùng một cây nhưng khác kích thước, loại chậu, giá
CREATE TABLE IF NOT EXISTS plant_variants (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plant_id   BIGINT NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  sku        VARCHAR(50) NOT NULL,
  name       VARCHAR(100) NOT NULL,
  price      BIGINT NOT NULL DEFAULT 0 CHECK (price >= 0),
  active     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS plant_variants_plant_sku_uq ON plant_variants (plant_id, lower(sku));

CREATE TABLE IF NOT EXISTS accessories (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id    BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  category_id BIGINT REFERENCES categories(id) ON DELETE RESTRICT,
  name        VARCHAR(150) NOT NULL,
  description TEXT,
  price       BIGINT NOT NULL DEFAULT 0 CHECK (price >= 0),
  unit        VARCHAR(20) NOT NULL DEFAULT 'cái',
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS accessories_store_name_uq ON accessories (store_id, lower(name));
CREATE INDEX IF NOT EXISTS accessories_category_idx ON accessories (category_id);

DROP TRIGGER IF EXISTS categories_set_updated_at ON categories;
CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS plants_set_updated_at ON plants;
CREATE TRIGGER plants_set_updated_at
  BEFORE UPDATE ON plants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS plant_variants_set_updated_at ON plant_variants;
CREATE TRIGGER plant_variants_set_updated_at
  BEFORE UPDATE ON plant_variants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

DROP TRIGGER IF EXISTS accessories_set_updated_at ON accessories;
CREATE TRIGGER accessories_set_updated_at
  BEFORE UPDATE ON accessories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Quyền mới
INSERT INTO permissions (code, description) VALUES
  ('store:delete',       'Xóa cửa hàng hoặc chi nhánh'),
  ('category:read',      'Xem danh mục'),
  ('category:create',    'Tạo danh mục'),
  ('category:update',    'Sửa danh mục'),
  ('category:delete',    'Xóa danh mục'),
  ('accessory:read',     'Xem phụ kiện'),
  ('accessory:create',   'Thêm phụ kiện'),
  ('accessory:update',   'Sửa phụ kiện'),
  ('accessory:delete',   'Xóa phụ kiện')
ON CONFLICT (code) DO NOTHING;

-- platform_admin luôn có mọi quyền
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p WHERE r.name = 'platform_admin'
ON CONFLICT DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM (VALUES
  ('store_owner', 'store:create'), ('store_owner', 'store:delete'),
  ('store_owner', 'category:read'), ('store_owner', 'category:create'), ('store_owner', 'category:update'), ('store_owner', 'category:delete'),
  ('store_owner', 'accessory:read'), ('store_owner', 'accessory:create'), ('store_owner', 'accessory:update'), ('store_owner', 'accessory:delete'),
  ('store_manager', 'category:read'), ('store_manager', 'category:create'), ('store_manager', 'category:update'), ('store_manager', 'category:delete'),
  ('store_manager', 'accessory:read'), ('store_manager', 'accessory:create'), ('store_manager', 'accessory:update'), ('store_manager', 'accessory:delete'),
  ('sales_staff', 'store:read'), ('sales_staff', 'category:read'), ('sales_staff', 'accessory:read'),
  ('warehouse_staff', 'store:read'), ('warehouse_staff', 'category:read'), ('warehouse_staff', 'accessory:read')
) AS m(role_name, code)
JOIN roles r ON r.name = m.role_name
JOIN permissions p ON p.code = m.code
ON CONFLICT DO NOTHING;

COMMIT;
