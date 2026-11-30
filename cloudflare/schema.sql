CREATE TABLE IF NOT EXISTS kasir_kv (
  key TEXT PRIMARY KEY NOT NULL,
  value TEXT NOT NULL,
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_kasir_kv_updated_at
  ON kasir_kv(updated_at);
