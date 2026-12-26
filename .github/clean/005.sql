CREATE TABLE IF NOT EXISTS customer_settings(
 customer_id TEXT PRIMARY KEY REFERENCES customers(id),
 accent INTEGER NOT NULL CHECK(accent BETWEEN 0 AND 7),
 lang TEXT NOT NULL CHECK(lang IN ('id','en')),
 light INTEGER NOT NULL CHECK(light IN (0,1)),
 avatar TEXT NOT NULL DEFAULT '',
 revision INTEGER NOT NULL DEFAULT 1
);
CREATE TABLE IF NOT EXISTS install_counts(
 day TEXT NOT NULL,event TEXT NOT NULL CHECK(event IN ('click','installed','open')),
 hits INTEGER NOT NULL,PRIMARY KEY(day,event)
);
CREATE TABLE IF NOT EXISTS reward_requests(
 id TEXT PRIMARY KEY,customer_id TEXT NOT NULL REFERENCES customers(id),
 gift TEXT NOT NULL REFERENCES admin_records(id),name TEXT NOT NULL,
 cost INTEGER NOT NULL CHECK(cost>0),status TEXT NOT NULL CHECK(status IN ('pending','approved','cancelled')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
