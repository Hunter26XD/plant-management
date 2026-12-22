-- PostgreSQL 15+
BEGIN;

CREATE TABLE accounts (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  email         VARCHAR(255) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  full_name     VARCHAR(100) NOT NULL,
  status        VARCHAR(20)  NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'locked', 'disabled')),
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX accounts_email_lower_uq ON accounts (lower(email));

CREATE TABLE stores (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name       VARCHAR(150) NOT NULL,
  address    TEXT,
  phone      VARCHAR(30),
  -- Chi nhánh là một cửa hàng có parent_id trỏ tới cửa hàng chính (chỉ một cấp)
  parent_id  BIGINT REFERENCES stores(id) ON DELETE RESTRICT,
  status     VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stores_parent_not_self CHECK (parent_id IS NULL OR parent_id <> id)
);
CREATE INDEX stores_parent_idx ON stores (parent_id);

CREATE TABLE roles (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name        VARCHAR(50) NOT NULL UNIQUE,
  scope       VARCHAR(10) NOT NULL CHECK (scope IN ('platform', 'store')),
  description TEXT,
  is_system   BOOLEAN NOT NULL DEFAULT false,  -- vai trò mặc định của hệ thống: không xóa, không đổi tên
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE permissions (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  code        VARCHAR(100) NOT NULL UNIQUE CHECK (code ~ '^[a-z_]+:[a-z_]+$'),
  description TEXT
);

CREATE TABLE account_roles (
  account_id  BIGINT NOT NULL REFERENCES accounts(id) ON DELETE CASCADE,
  role_id     BIGINT NOT NULL REFERENCES roles(id)    ON DELETE RESTRICT,
  store_id    BIGINT REFERENCES stores(id) ON DELETE CASCADE,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (account_id, role_id, store_id)
);
CREATE INDEX account_roles_store_idx ON account_roles (store_id);

-- role platform không gắn cửa hàng, role store bắt buộc có cửa hàng
CREATE FUNCTION check_role_scope() RETURNS trigger AS $$
BEGIN
  IF (SELECT scope FROM roles WHERE id = NEW.role_id) = 'platform' THEN
    IF NEW.store_id IS NOT NULL THEN RAISE EXCEPTION 'platform role must not have store_id'; END IF;
  ELSIF NEW.store_id IS NULL THEN
    RAISE EXCEPTION 'store role requires store_id';
  END IF;
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER account_roles_check_scope
  BEFORE INSERT OR UPDATE ON account_roles
  FOR EACH ROW EXECUTE FUNCTION check_role_scope();
CREATE INDEX account_roles_role_idx ON account_roles (role_id);

CREATE TABLE role_permissions (
  role_id       BIGINT NOT NULL REFERENCES roles(id)       ON DELETE CASCADE,
  permission_id BIGINT NOT NULL REFERENCES permissions(id) ON DELETE CASCADE,
  PRIMARY KEY (role_id, permission_id)
);
CREATE INDEX role_permissions_permission_idx ON role_permissions (permission_id);

CREATE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END $$ LANGUAGE plpgsql;

CREATE TRIGGER accounts_set_updated_at
  BEFORE UPDATE ON accounts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TABLE categories (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id    BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  name        VARCHAR(100) NOT NULL,
  description TEXT,
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX categories_store_name_uq ON categories (store_id, lower(name));

CREATE TABLE plants (
  id          BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id    BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  category_id BIGINT REFERENCES categories(id) ON DELETE RESTRICT,
  name        VARCHAR(150) NOT NULL,
  description TEXT,
  active      BOOLEAN NOT NULL DEFAULT true,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX plants_store_name_uq ON plants (store_id, lower(name));
CREATE INDEX plants_category_idx ON plants (category_id);

-- Biến thể của cây: cùng một cây nhưng khác kích thước, loại chậu, giá
CREATE TABLE plant_variants (
  id         BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  plant_id   BIGINT NOT NULL REFERENCES plants(id) ON DELETE CASCADE,
  sku        VARCHAR(50) NOT NULL,
  name       VARCHAR(100) NOT NULL,
  price      BIGINT NOT NULL DEFAULT 0 CHECK (price >= 0),
  active     BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX plant_variants_plant_sku_uq ON plant_variants (plant_id, lower(sku));

CREATE TABLE accessories (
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
CREATE UNIQUE INDEX accessories_store_name_uq ON accessories (store_id, lower(name));
CREATE INDEX accessories_category_idx ON accessories (category_id);

CREATE TRIGGER categories_set_updated_at
  BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER plants_set_updated_at
  BEFORE UPDATE ON plants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER plant_variants_set_updated_at
  BEFORE UPDATE ON plant_variants
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE TRIGGER accessories_set_updated_at
  BEFORE UPDATE ON accessories
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

-- Nhập kho: phiếu nhập (nháp rồi đã nhập kho), các dòng hàng của phiếu và tồn kho theo cửa hàng hoặc chi nhánh
CREATE SEQUENCE stock_receipt_seq;

CREATE TABLE stock_receipts (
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
CREATE UNIQUE INDEX stock_receipts_store_code_uq ON stock_receipts (store_id, lower(code));
CREATE INDEX stock_receipts_store_status_idx ON stock_receipts (store_id, status);

-- Mỗi dòng là một biến thể của cây HOẶC một phụ kiện (đúng một trong hai)
CREATE TABLE stock_receipt_items (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  receipt_id   BIGINT NOT NULL REFERENCES stock_receipts(id) ON DELETE CASCADE,
  variant_id   BIGINT REFERENCES plant_variants(id) ON DELETE RESTRICT,
  accessory_id BIGINT REFERENCES accessories(id) ON DELETE RESTRICT,
  quantity     INTEGER NOT NULL CHECK (quantity > 0),
  unit_cost    BIGINT NOT NULL DEFAULT 0 CHECK (unit_cost >= 0),
  CONSTRAINT stock_receipt_items_one_item CHECK ((variant_id IS NOT NULL) <> (accessory_id IS NOT NULL))
);
CREATE INDEX stock_receipt_items_receipt_idx ON stock_receipt_items (receipt_id);
CREATE UNIQUE INDEX stock_receipt_items_variant_uq ON stock_receipt_items (receipt_id, variant_id) WHERE variant_id IS NOT NULL;
CREATE UNIQUE INDEX stock_receipt_items_accessory_uq ON stock_receipt_items (receipt_id, accessory_id) WHERE accessory_id IS NOT NULL;

CREATE TABLE stock_levels (
  id           BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  store_id     BIGINT NOT NULL REFERENCES stores(id) ON DELETE RESTRICT,
  variant_id   BIGINT REFERENCES plant_variants(id) ON DELETE RESTRICT,
  accessory_id BIGINT REFERENCES accessories(id) ON DELETE RESTRICT,
  quantity     BIGINT NOT NULL DEFAULT 0 CHECK (quantity >= 0),
  updated_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT stock_levels_one_item CHECK ((variant_id IS NOT NULL) <> (accessory_id IS NOT NULL))
);
CREATE UNIQUE INDEX stock_levels_variant_uq ON stock_levels (store_id, variant_id) WHERE variant_id IS NOT NULL;
CREATE UNIQUE INDEX stock_levels_accessory_uq ON stock_levels (store_id, accessory_id) WHERE accessory_id IS NOT NULL;

CREATE TRIGGER stock_receipts_set_updated_at
  BEFORE UPDATE ON stock_receipts
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();

COMMIT;
