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
  status     VARCHAR(20) NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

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

COMMIT;
