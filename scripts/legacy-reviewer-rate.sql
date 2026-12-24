CREATE TABLE IF NOT EXISTS muja_reviewer_rate(ip_key TEXT PRIMARY KEY,window_id INTEGER NOT NULL,attempts INTEGER NOT NULL CHECK(attempts BETWEEN 1 AND 5));
CREATE INDEX IF NOT EXISTS muja_reviewer_rate_window ON muja_reviewer_rate(window_id);
