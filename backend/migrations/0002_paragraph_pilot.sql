-- Additive pilot schema: no changes to existing accounts or progress.
CREATE TABLE IF NOT EXISTS coach_didactic_packages (
 version TEXT PRIMARY KEY, payload_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE TABLE IF NOT EXISTS coach_paragraph_slots (
 id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,
 exercise_id TEXT NOT NULL, package_version TEXT NOT NULL REFERENCES coach_didactic_packages(version),
 snapshot_json TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 UNIQUE(user_id,exercise_id,package_version)
);
CREATE TABLE IF NOT EXISTS coach_paragraph_attempts (
 id TEXT PRIMARY KEY, slot_id TEXT NOT NULL REFERENCES coach_paragraph_slots(id) ON DELETE CASCADE,
 request_id TEXT NOT NULL, seq INTEGER NOT NULL CHECK(seq BETWEEN 1 AND 30),
 answer TEXT NOT NULL, feedback_json TEXT NOT NULL,
 total INTEGER NOT NULL CHECK(total BETWEEN 0 AND 100),
 assisted INTEGER NOT NULL CHECK(assisted IN (0,1)),
 model TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
 expert_json TEXT, expert_seen_at TEXT,
 UNIQUE(slot_id,request_id), UNIQUE(slot_id,seq)
);
CREATE INDEX IF NOT EXISTS coach_paragraph_attempt_slot ON coach_paragraph_attempts(slot_id,seq);
