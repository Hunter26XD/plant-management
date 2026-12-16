-- Chạy lại nhiều lần được (idempotent)
BEGIN;

INSERT INTO roles (name, scope, description) VALUES
  ('platform_admin', 'platform', 'Quản trị nền tảng'),
  ('store_owner', 'store', 'Chủ cửa hàng'),
  ('store_manager', 'store', 'Quản lý cửa hàng'),
  ('sales_staff', 'store', 'Nhân viên bán hàng'),
  ('warehouse_staff', 'store', 'Nhân viên kho')
ON CONFLICT (name) DO NOTHING;

INSERT INTO permissions (code, description) VALUES
  ('profile:read', 'Xem hồ sơ của mình'),
  ('profile:update', 'Sửa hồ sơ của mình'),
  ('store:read', 'Xem cửa hàng'),
  ('store:create', 'Tạo cửa hàng'),
  ('store:update', 'Sửa hoặc tạm ngưng cửa hàng'),
  ('account:read', 'Xem tài khoản'),
  ('account:create', 'Tạo tài khoản'),
  ('account:update', 'Sửa hoặc khóa tài khoản'),
  ('account:delete', 'Xóa tài khoản'),
  ('role:read', 'Xem role và quyền'),
  ('role:assign', 'Gán hoặc gỡ role'),
  ('plant:read', 'Xem cây'),
  ('plant:create', 'Thêm cây'),
  ('plant:update', 'Sửa cây'),
  ('plant:delete', 'Xóa cây'),
  ('inventory:read', 'Xem tồn kho'),
  ('inventory:import', 'Nhập kho'),
  ('inventory:export', 'Xuất kho'),
  ('inventory:adjust', 'Điều chỉnh tồn kho'),
  ('consultation:read', 'Xem phiếu tư vấn'),
  ('consultation:create', 'Tạo phiếu tư vấn'),
  ('consultation:update', 'Sửa phiếu tư vấn'),
  ('report:read', 'Xem báo cáo')
ON CONFLICT (code) DO NOTHING;

INSERT INTO role_permissions (role_id, permission_id)
SELECT r.id, p.id
FROM (VALUES
  ('platform_admin', 'profile:read'),
  ('platform_admin', 'profile:update'),
  ('platform_admin', 'store:read'),
  ('platform_admin', 'store:create'),
  ('platform_admin', 'store:update'),
  ('platform_admin', 'account:read'),
  ('platform_admin', 'account:create'),
  ('platform_admin', 'account:update'),
  ('platform_admin', 'account:delete'),
  ('platform_admin', 'role:read'),
  ('platform_admin', 'role:assign'),
  ('store_owner', 'profile:read'),
  ('store_owner', 'profile:update'),
  ('store_owner', 'store:read'),
  ('store_owner', 'store:update'),
  ('store_owner', 'account:read'),
  ('store_owner', 'account:create'),
  ('store_owner', 'account:update'),
  ('store_owner', 'role:read'),
  ('store_owner', 'role:assign'),
  ('store_owner', 'plant:read'),
  ('store_owner', 'plant:create'),
  ('store_owner', 'plant:update'),
  ('store_owner', 'plant:delete'),
  ('store_owner', 'inventory:read'),
  ('store_owner', 'inventory:import'),
  ('store_owner', 'inventory:export'),
  ('store_owner', 'inventory:adjust'),
  ('store_owner', 'consultation:read'),
  ('store_owner', 'consultation:create'),
  ('store_owner', 'consultation:update'),
  ('store_owner', 'report:read'),
  ('store_manager', 'profile:read'),
  ('store_manager', 'profile:update'),
  ('store_manager', 'store:read'),
  ('store_manager', 'account:read'),
  ('store_manager', 'plant:read'),
  ('store_manager', 'plant:create'),
  ('store_manager', 'plant:update'),
  ('store_manager', 'plant:delete'),
  ('store_manager', 'inventory:read'),
  ('store_manager', 'inventory:import'),
  ('store_manager', 'inventory:export'),
  ('store_manager', 'inventory:adjust'),
  ('store_manager', 'consultation:read'),
  ('store_manager', 'consultation:create'),
  ('store_manager', 'consultation:update'),
  ('store_manager', 'report:read'),
  ('sales_staff', 'profile:read'),
  ('sales_staff', 'profile:update'),
  ('sales_staff', 'plant:read'),
  ('sales_staff', 'inventory:read'),
  ('sales_staff', 'consultation:read'),
  ('sales_staff', 'consultation:create'),
  ('sales_staff', 'consultation:update'),
  ('warehouse_staff', 'profile:read'),
  ('warehouse_staff', 'profile:update'),
  ('warehouse_staff', 'plant:read'),
  ('warehouse_staff', 'inventory:read'),
  ('warehouse_staff', 'inventory:import'),
  ('warehouse_staff', 'inventory:export')
) AS m(role_name, code)
JOIN roles r ON r.name = m.role_name
JOIN permissions p ON p.code = m.code
ON CONFLICT DO NOTHING;

COMMIT;
