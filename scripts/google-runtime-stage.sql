CREATE TABLE IF NOT EXISTS muja_google_runtime_stage (slot INTEGER PRIMARY KEY CHECK(slot=1), stage TEXT NOT NULL CHECK(length(stage)<=64), observed_at INTEGER NOT NULL);
