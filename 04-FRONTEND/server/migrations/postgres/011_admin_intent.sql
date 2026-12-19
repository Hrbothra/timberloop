-- v12 equivalent for PostgreSQL deployments: admin role + focus intent.
ALTER TABLE users ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'user';
ALTER TABLE focus_sessions ADD COLUMN IF NOT EXISTS intent TEXT;
CREATE INDEX IF NOT EXISTS idx_users_role ON users (role);
