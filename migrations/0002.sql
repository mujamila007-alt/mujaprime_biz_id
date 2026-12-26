CREATE TABLE profiles(customer_id TEXT PRIMARY KEY NOT NULL REFERENCES customers(id),name TEXT NOT NULL,wa TEXT NOT NULL UNIQUE,salt TEXT NOT NULL,verifier TEXT NOT NULL);
CREATE TABLE sessions(digest TEXT PRIMARY KEY NOT NULL,customer_id TEXT NOT NULL REFERENCES customers(id),expires INTEGER NOT NULL);
CREATE INDEX session_expiry ON sessions(expires);
CREATE TABLE limits(bucket TEXT PRIMARY KEY NOT NULL, attempts INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE INDEX limit_expiry ON limits(expires);
