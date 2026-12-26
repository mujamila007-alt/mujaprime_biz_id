CREATE TABLE IF NOT EXISTS order_destinations (
 order_id TEXT PRIMARY KEY NOT NULL REFERENCES orders(id),
 destination TEXT NOT NULL CHECK(destination IN ('status-aktif','status-whatsapp','status-whatsapp-admin2'))
);
