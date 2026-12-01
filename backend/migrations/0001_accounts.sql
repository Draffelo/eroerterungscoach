CREATE TABLE IF NOT EXISTS coach_users (
 id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE, display_name TEXT NOT NULL,
 role TEXT NOT NULL CHECK(role IN ('admin','student')), salt TEXT NOT NULL, password_hash TEXT NOT NULL,
 created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS coach_sessions (
 token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,
 expires_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS coach_sessions_user ON coach_sessions(user_id);
CREATE TABLE IF NOT EXISTS coach_progress (
 user_id TEXT PRIMARY KEY REFERENCES coach_users(id) ON DELETE CASCADE,
 state_json TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 0, epoch INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS coach_images (
 user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,
 image_id TEXT NOT NULL, image_data TEXT NOT NULL, PRIMARY KEY(user_id,image_id)
);
