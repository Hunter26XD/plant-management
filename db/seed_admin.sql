-- Tạo admin đầu tiên. Không lưu mật khẩu hay hash trong repo.
-- psql -d rbac -v email="admin@example.com" -v hash='<bcrypt hash>' -f db/seed_admin.sql
\set ON_ERROR_STOP on
BEGIN;

INSERT INTO accounts (email, password_hash, full_name)
VALUES (:'email', :'hash', 'Platform Admin')
ON CONFLICT ((lower(email))) DO NOTHING;

INSERT INTO account_roles (account_id, role_id)
SELECT a.id, r.id FROM accounts a, roles r
WHERE lower(a.email) = lower(:'email') AND r.name = 'platform_admin'
ON CONFLICT DO NOTHING;

COMMIT;
