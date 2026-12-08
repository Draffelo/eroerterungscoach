-- Student settings are independent of progress and assessment history.
CREATE TABLE IF NOT EXISTS coach_student_profiles (
 user_id TEXT PRIMARY KEY REFERENCES coach_users(id) ON DELETE CASCADE,
 grade INTEGER NOT NULL CHECK(grade BETWEEN 8 AND 13),
 difficulty TEXT NOT NULL CHECK(difficulty IN ('adaptive','grade','advanced')),
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
);
