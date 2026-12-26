CREATE TABLE IF NOT EXISTS pay_config (
 id INTEGER PRIMARY KEY CHECK(id=1), routes TEXT NOT NULL CHECK(json_valid(routes))
);
CREATE TABLE IF NOT EXISTS pay_requests (
 order_id TEXT PRIMARY KEY REFERENCES orders(id),
 method TEXT NOT NULL CHECK(method IN ('gopay','dana','bsi','qris')),
 expires INTEGER NOT NULL, points INTEGER NOT NULL,
 image TEXT, submitted INTEGER, reviewed INTEGER,
 decision TEXT CHECK(decision IN ('paid','cancelled')), action_id TEXT UNIQUE,
 transfer_ref TEXT UNIQUE, reviewer TEXT
);
CREATE INDEX IF NOT EXISTS pay_deadline ON pay_requests(expires) WHERE submitted IS NULL;
