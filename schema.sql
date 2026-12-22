CREATE TABLE IF NOT EXISTS offer_link_health (
  offer_id TEXT PRIMARY KEY,
  offer_name TEXT,
  url TEXT NOT NULL,
  is_ok INTEGER NOT NULL,
  http_status INTEGER,
  error TEXT,
  checked_at TEXT NOT NULL,
  last_ok_at TEXT,
  consecutive_failures INTEGER NOT NULL DEFAULT 0,
  alert_state TEXT NOT NULL DEFAULT 'unknown'
);

CREATE INDEX IF NOT EXISTS idx_offer_link_health_state
ON offer_link_health (alert_state, checked_at);
