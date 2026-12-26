-- Fresh SHOP database only. No existing customer records are copied.
CREATE TABLE muja_login_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER NOT NULL,attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 60));
CREATE INDEX shop_rate_expiry ON muja_login_rate(window_id);
CREATE TABLE muja_google_nonce(nonce_hash TEXT PRIMARY KEY,browser_hash TEXT NOT NULL,expires_at INTEGER NOT NULL);
CREATE INDEX shop_nonce_expiry ON muja_google_nonce(expires_at);
CREATE TABLE shop_members (
 id TEXT PRIMARY KEY NOT NULL, subject TEXT NOT NULL UNIQUE,
 email TEXT NOT NULL UNIQUE, name TEXT NOT NULL, active INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE shop_sessions (
 digest TEXT PRIMARY KEY NOT NULL, member TEXT NOT NULL REFERENCES shop_members(id), expires INTEGER NOT NULL
);
CREATE INDEX shop_expiry ON shop_sessions(expires);
CREATE TABLE shop_orders (
 id TEXT PRIMARY KEY NOT NULL, member TEXT NOT NULL REFERENCES shop_members(id),
 product TEXT NOT NULL, title TEXT NOT NULL,
 amount INTEGER NOT NULL CHECK(amount BETWEEN 1 AND 1000000000), created INTEGER NOT NULL,
 state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','paid','cancelled')),
 receipt TEXT UNIQUE, reviewer TEXT, reviewed INTEGER,
 CHECK(state!='paid' OR (receipt IS NOT NULL AND reviewer IS NOT NULL))
);
CREATE INDEX shop_history ON shop_orders(member,created);
CREATE INDEX shop_inventory ON shop_orders(product,state);
CREATE UNIQUE INDEX shop_pending ON shop_orders(member) WHERE state='pending';
