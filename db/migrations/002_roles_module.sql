-- Nâng cấp database đã có (schema bài trước) để dùng module quản lý vai trò.
-- Chạy được nhiều lần. Dùng: psql -U postgres -d rbac -v ON_ERROR_STOP=1 -f db/migrations/002_roles_module.sql
BEGIN;

ALTER TABLE roles ADD COLUMN IF NOT EXISTS is_system BOOLEAN NOT NULL DEFAULT false;
UPDATE roles SET is_system = true
 WHERE name IN ('platform_admin', 'store_owner', 'store_manager', 'sales_staff', 'warehouse_staff');

INSERT INTO permissions (code, description) VALUES
  ('role:read',       'Xem vai trò'),
  ('role:create',     'Tạo vai trò'),
  ('role:update',     'Sửa vai trò và quyền của vai trò'),
  ('role:delete',     'Xóa vai trò'),
  ('permission:read', 'Xem danh sách quyền')
ON CONFLICT (code) DO NOTHING;

-- platform_admin luôn có mọi quyền
INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id FROM roles r CROSS JOIN permissions p
 WHERE r.name = 'platform_admin'
ON CONFLICT DO NOTHING;

COMMIT;
