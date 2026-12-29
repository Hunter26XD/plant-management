-- Cấu hình quy tắc giá. Chạy sau 005_retail_pos.sql. Chạy được nhiều lần.
BEGIN;

CREATE TABLE IF NOT EXISTS pricing_rules (
  id             BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  type           VARCHAR(40) NOT NULL,
  params         JSONB NOT NULL,
  priority       INTEGER NOT NULL CHECK (priority >= 0),
  effective_from TIMESTAMPTZ NOT NULL DEFAULT now(),
  effective_to   TIMESTAMPTZ,
  created_by     BIGINT REFERENCES accounts(id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (effective_to IS NULL OR effective_to > effective_from)
);
-- Mỗi loại chỉ có một bản chưa đóng
CREATE UNIQUE INDEX IF NOT EXISTS pricing_rules_open_uq ON pricing_rules (type) WHERE effective_to IS NULL;

INSERT INTO pricing_rules (type, params, priority)
SELECT v.type, v.params::jsonb, v.priority
FROM (VALUES
  ('WHOLESALE_TIER', '{"tiers":[{"minQty":20,"percentOff":10},{"minQty":50,"percentOff":15}]}', 10),
  ('CATEGORY_DISCOUNT', '{"categories":["Sen đá"],"percentOff":5}', 20),
  ('VAT', '{"percent":8}', 90)
) AS v(type, params, priority)
WHERE NOT EXISTS (SELECT 1 FROM pricing_rules r WHERE r.type = v.type);

INSERT INTO permissions (code, description) VALUES ('pricing:manage', 'Tạo phiên bản quy tắc giá')
ON CONFLICT (code) DO NOTHING;
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
WHERE r.name = 'platform_admin' AND p.code = 'pricing:manage'
ON CONFLICT DO NOTHING;

COMMIT;
