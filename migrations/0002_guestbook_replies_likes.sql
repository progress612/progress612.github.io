-- GT EDU Guestbook Replies & Likes Schema
CREATE TABLE IF NOT EXISTS message_replies (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  message_id INTEGER NOT NULL,
  user_id INTEGER,
  author_name TEXT NOT NULL,
  reply_to_author TEXT,
  content TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', '+8 hours')),
  FOREIGN KEY (message_id) REFERENCES messages(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_message_replies_msg_id
  ON message_replies (message_id, id ASC);

CREATE TABLE IF NOT EXISTS message_likes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  target_type TEXT NOT NULL DEFAULT 'message',
  target_id INTEGER NOT NULL,
  liker_key TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now', '+8 hours')),
  UNIQUE(target_type, target_id, liker_key)
);

CREATE INDEX IF NOT EXISTS idx_message_likes_target
  ON message_likes (target_type, target_id);
