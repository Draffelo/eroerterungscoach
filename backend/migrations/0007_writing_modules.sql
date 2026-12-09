-- Additive, replay-safe. Legacy progress, images, knowledge and wallet history remain in place.
CREATE TABLE IF NOT EXISTS coach_writing_profiles (
 user_id TEXT PRIMARY KEY REFERENCES coach_users(id) ON DELETE CASCADE,
 grade INTEGER CHECK(grade BETWEEN 5 AND 13),
 difficulty TEXT NOT NULL DEFAULT 'adaptive' CHECK(difficulty IN ('adaptive','grade','advanced')),
 modules TEXT NOT NULL DEFAULT '["argument"]' CHECK(json_valid(modules)),
 default_module TEXT NOT NULL DEFAULT 'argument',
 starts_on TEXT, daily_count INTEGER NOT NULL DEFAULT 3 CHECK(daily_count BETWEEN 1 AND 3)
);
INSERT OR IGNORE INTO coach_writing_profiles(user_id,grade,difficulty)
 SELECT u.id,p.grade,COALESCE(p.difficulty,'adaptive') FROM coach_users u
 LEFT JOIN coach_student_profiles p ON u.id=p.user_id WHERE u.role='student';
CREATE TRIGGER IF NOT EXISTS coach_writing_new_student AFTER INSERT ON coach_users
 WHEN NEW.role='student' BEGIN
 INSERT INTO coach_writing_profiles(user_id) VALUES(NEW.id);
END;
CREATE TABLE IF NOT EXISTS coach_module_progress (
 user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,module TEXT NOT NULL,
 state_json TEXT NOT NULL DEFAULT '{}', revision INTEGER NOT NULL DEFAULT 0,epoch INTEGER NOT NULL DEFAULT 0,
 updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,PRIMARY KEY(user_id,module)
);
CREATE TABLE IF NOT EXISTS coach_module_images (
 user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,module TEXT NOT NULL,
 image_id TEXT NOT NULL,image_data TEXT NOT NULL,PRIMARY KEY(user_id,module,image_id)
);
CREATE TABLE IF NOT EXISTS coach_module_documents (
 module TEXT NOT NULL,version TEXT NOT NULL,name TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),
 sha256 TEXT NOT NULL,PRIMARY KEY(module,version,name)
);
CREATE TABLE IF NOT EXISTS coach_module_attempts (
 user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,module TEXT NOT NULL,
 kind TEXT NOT NULL,task_id TEXT NOT NULL,request_id TEXT NOT NULL,version TEXT NOT NULL,
 event_id TEXT NOT NULL, answer TEXT NOT NULL,feedback TEXT NOT NULL CHECK(json_valid(feedback)),
 assisted INTEGER NOT NULL,first_draft INTEGER NOT NULL,created_at TEXT NOT NULL,
 PRIMARY KEY(user_id,module,request_id)
);
CREATE INDEX IF NOT EXISTS coach_module_task_history ON coach_module_attempts(user_id,module,kind,task_id,created_at);
CREATE UNIQUE INDEX IF NOT EXISTS coach_module_first ON coach_module_attempts(user_id,module,kind,task_id) WHERE first_draft=1;
CREATE TABLE IF NOT EXISTS coach_module_help (
 user_id TEXT NOT NULL,module TEXT NOT NULL,kind TEXT NOT NULL,task_id TEXT NOT NULL,PRIMARY KEY(user_id,module,kind,task_id)
);
CREATE TABLE IF NOT EXISTS coach_module_awards (
 user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,module TEXT NOT NULL,
 kind TEXT NOT NULL,task_id TEXT NOT NULL,coins INTEGER NOT NULL CHECK(coins>0),PRIMARY KEY(user_id,module,kind,task_id)
);
CREATE TABLE IF NOT EXISTS coach_module_daily (
 user_id TEXT NOT NULL,module TEXT NOT NULL,day TEXT NOT NULL,payload TEXT NOT NULL CHECK(json_valid(payload)),
 PRIMARY KEY(user_id,module,day)
);
