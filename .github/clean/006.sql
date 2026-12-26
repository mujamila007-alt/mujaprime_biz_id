CREATE TABLE IF NOT EXISTS admin_sessions (
 digest TEXT PRIMARY KEY NOT NULL, created_at INTEGER NOT NULL, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_sessions_expires ON admin_sessions(expires);
CREATE TABLE IF NOT EXISTS admin_login_limits (
 bucket TEXT PRIMARY KEY NOT NULL, attempts INTEGER NOT NULL DEFAULT 0, expires INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_admin_login_limits_expires ON admin_login_limits(expires);
