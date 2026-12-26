CREATE TABLE customers (
 id TEXT PRIMARY KEY NOT NULL,
 email TEXT NOT NULL UNIQUE COLLATE NOCASE,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE products (
 id TEXT PRIMARY KEY NOT NULL,
 parent_id TEXT REFERENCES products(id) ON DELETE RESTRICT,
 name TEXT NOT NULL CHECK(length(trim(name)) BETWEEN 1 AND 120),
 method TEXT NOT NULL CHECK(method IN ('direct','list','list2')),
 price INTEGER NOT NULL CHECK(price BETWEEN 0 AND 999999999999),
 stock INTEGER NOT NULL CHECK(stock BETWEEN 0 AND 999999999),
 points INTEGER NOT NULL DEFAULT 0 CHECK(points BETWEEN 0 AND 999999999),
 active INTEGER NOT NULL DEFAULT 0 CHECK(active IN (0,1)),
 position INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, old_price INTEGER NOT NULL DEFAULT 0, guide TEXT NOT NULL DEFAULT '', demo TEXT NOT NULL DEFAULT '', destination TEXT NOT NULL DEFAULT 'status-aktif', image TEXT NOT NULL DEFAULT '', category TEXT NOT NULL DEFAULT '', description TEXT NOT NULL DEFAULT '', rating REAL NOT NULL DEFAULT 0, discount INTEGER NOT NULL DEFAULT 0, sold INTEGER NOT NULL DEFAULT 0, kind TEXT NOT NULL DEFAULT 'Produk', revision INTEGER NOT NULL DEFAULT 1,
 CHECK(parent_id IS NULL OR (method='direct' AND parent_id<>id)),
 CHECK(method<>'direct' OR price>0)
);
CREATE TABLE orders (
 id TEXT PRIMARY KEY NOT NULL,
 customer_id TEXT NOT NULL REFERENCES customers(id),
 request_id TEXT NOT NULL,
 status TEXT NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','paid','cancelled','refunded')),
 total INTEGER NOT NULL CHECK(total>0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(customer_id,request_id)
);
CREATE TABLE order_items (
 order_id TEXT NOT NULL REFERENCES orders(id),
 product_id TEXT NOT NULL REFERENCES products(id),
 name TEXT NOT NULL,
 quantity INTEGER NOT NULL CHECK(quantity>0),
 unit_price INTEGER NOT NULL CHECK(unit_price>0),
 PRIMARY KEY(order_id,product_id)
);
CREATE TABLE ledger (
 id TEXT PRIMARY KEY NOT NULL,
 customer_id TEXT NOT NULL REFERENCES customers(id),
 reference TEXT NOT NULL UNIQUE,
 unit TEXT NOT NULL CHECK(unit IN ('IDR','points')),
 amount INTEGER NOT NULL CHECK(amount<>0),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE payments (
 id TEXT PRIMARY KEY NOT NULL,
 order_id TEXT NOT NULL REFERENCES orders(id),
 provider_ref TEXT NOT NULL UNIQUE,
 amount INTEGER NOT NULL CHECK(amount>0),
 status TEXT NOT NULL CHECK(status IN ('pending','confirmed','failed','refunded')),
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE profiles(customer_id TEXT PRIMARY KEY NOT NULL REFERENCES customers(id),name TEXT NOT NULL,wa TEXT NOT NULL UNIQUE,salt TEXT NOT NULL,verifier TEXT NOT NULL);
CREATE TABLE sessions(digest TEXT PRIMARY KEY NOT NULL,customer_id TEXT NOT NULL REFERENCES customers(id),expires INTEGER NOT NULL);
CREATE TABLE limits(bucket TEXT PRIMARY KEY NOT NULL, attempts INTEGER NOT NULL,expires INTEGER NOT NULL);
CREATE TABLE catalog_admins(customer_id TEXT PRIMARY KEY NOT NULL REFERENCES customers(id));
CREATE TABLE catalog_media(id TEXT PRIMARY KEY NOT NULL, data TEXT NOT NULL);
CREATE TABLE admin_records(id TEXT PRIMARY KEY NOT NULL, area TEXT NOT NULL, payload TEXT NOT NULL, created_at TEXT DEFAULT CURRENT_TIMESTAMP);