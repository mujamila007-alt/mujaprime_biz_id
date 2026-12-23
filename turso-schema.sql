-- MujaPrime Turso document-store foundation.
-- Additive only: existing business tables are preserved.
CREATE TABLE IF NOT EXISTS muja_collections (
  name TEXT PRIMARY KEY NOT NULL,
  created_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE TABLE IF NOT EXISTS muja_documents (
  collection_name TEXT NOT NULL REFERENCES muja_collections(name),
  document_id TEXT NOT NULL,
  data TEXT NOT NULL CHECK (json_valid(data) AND json_type(data) = 'object'),
  version INTEGER NOT NULL DEFAULT 1 CHECK (version > 0),
  created_at INTEGER NOT NULL DEFAULT (unixepoch()),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (collection_name, document_id)
) STRICT;

CREATE INDEX IF NOT EXISTS idx_muja_documents_collection_updated
  ON muja_documents(collection_name, updated_at DESC);

CREATE TABLE IF NOT EXISTS muja_images (
  collection_name TEXT NOT NULL,
  document_id TEXT NOT NULL,
  field_name TEXT NOT NULL,
  value TEXT NOT NULL,
  updated_at INTEGER NOT NULL DEFAULT (unixepoch()),
  PRIMARY KEY (collection_name, document_id, field_name),
  FOREIGN KEY (collection_name, document_id)
    REFERENCES muja_documents(collection_name, document_id) ON DELETE CASCADE
) STRICT;

CREATE TABLE IF NOT EXISTS muja_migration_checkpoints (
  source TEXT PRIMARY KEY NOT NULL,
  last_collection TEXT,
  last_document_id TEXT,
  documents_copied INTEGER NOT NULL DEFAULT 0 CHECK (documents_copied >= 0),
  images_copied INTEGER NOT NULL DEFAULT 0 CHECK (images_copied >= 0),
  source_fingerprint TEXT,
  completed INTEGER NOT NULL DEFAULT 0 CHECK (completed IN (0, 1)),
  updated_at INTEGER NOT NULL DEFAULT (unixepoch())
) STRICT;

CREATE INDEX IF NOT EXISTS idx_muja_documents_json_email
  ON muja_documents(collection_name, json_extract(data, '$.email'));
