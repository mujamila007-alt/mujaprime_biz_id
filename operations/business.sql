-- Apply after lab/schema.sql on a restored, isolated business database.
CREATE TABLE IF NOT EXISTS categories (
 id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, position INTEGER NOT NULL DEFAULT 0
) STRICT;
CREATE TABLE IF NOT EXISTS catalog_details (
 product TEXT PRIMARY KEY REFERENCES products(id), category_id TEXT REFERENCES categories(id),
 position INTEGER NOT NULL DEFAULT 0, sold INTEGER NOT NULL CHECK(sold>=0),
 reward INTEGER NOT NULL CHECK(reward>=0), old_price INTEGER CHECK(old_price>=0),
 discount INTEGER CHECK(discount BETWEEN 0 AND 100), public_image TEXT,
 public_fields TEXT NOT NULL DEFAULT '{}' CHECK(json_valid(public_fields) AND json_type(public_fields)='object')
) STRICT;
CREATE INDEX IF NOT EXISTS catalog_order ON catalog_details(category_id,position,product);
CREATE TABLE IF NOT EXISTS business_settings (
 name TEXT PRIMARY KEY, value TEXT NOT NULL CHECK(json_valid(value)), revision INTEGER NOT NULL CHECK(revision>0)
) STRICT;
CREATE INDEX IF NOT EXISTS ledger_history ON ledger(user_id,created,id);
CREATE INDEX IF NOT EXISTS orders_by_product ON orders(product,state);
