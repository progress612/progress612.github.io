-- GT EDU Exam Dashboard Guestbook & User Auth Schema
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL,
  username_lower TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  salt TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS messages (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER,
  author_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT '鼓励留言',
  content TEXT NOT NULL,
  is_pinned INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_messages_pinned_created
  ON messages (is_pinned DESC, id DESC);

-- Pinned founder message (permanent id = 1)
INSERT OR IGNORE INTO messages (id, user_id, author_name, category, content, is_pinned, created_at)
VALUES (
  1,
  NULL,
  'ProGress（站长）',
  '站长寄语',
  '酌贪泉而觉爽，处涸辙以犹欢。大家加油！',
  1,
  '2026-12-03 08:40:50'
);
