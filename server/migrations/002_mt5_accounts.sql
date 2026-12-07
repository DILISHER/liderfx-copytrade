-- MT5 account linking. Parol faqat shifrlangan holda (AES-256-GCM) saqlanadi.
CREATE TABLE IF NOT EXISTS mt5_accounts (
  id TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  role TEXT NOT NULL,
  login TEXT NOT NULL,
  server TEXT NOT NULL,
  account_type TEXT NOT NULL,
  secret TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending',
  status_message TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  UNIQUE (user_id, login, server)
);
