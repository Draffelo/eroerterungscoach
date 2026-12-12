-- Originals and reviewed transcription are immutable. Never join these records to training or rewards.
CREATE TABLE IF NOT EXISTS coach_external_essays (
 user_id TEXT NOT NULL REFERENCES coach_users(id) ON DELETE CASCADE,
 module TEXT NOT NULL, id TEXT NOT NULL, grade INTEGER NOT NULL,
 created TEXT NOT NULL, document TEXT NOT NULL CHECK(json_valid(document)),
 PRIMARY KEY(user_id,module,id)
);
CREATE TABLE IF NOT EXISTS coach_external_files (
 user_id TEXT NOT NULL, module TEXT NOT NULL, id TEXT NOT NULL,
 file_no INTEGER NOT NULL, part INTEGER NOT NULL, content TEXT NOT NULL,
 PRIMARY KEY(user_id,module,id,file_no,part),
 FOREIGN KEY(user_id,module,id) REFERENCES coach_external_essays(user_id,module,id) ON DELETE CASCADE
);
CREATE TABLE IF NOT EXISTS coach_external_results (
 user_id TEXT NOT NULL, module TEXT NOT NULL, id TEXT NOT NULL,
 job TEXT NOT NULL, created TEXT NOT NULL, lease TEXT NOT NULL, input TEXT NOT NULL,
 result TEXT CHECK(json_valid(result)),
 PRIMARY KEY(user_id,module,id,job),
 FOREIGN KEY(user_id,module,id) REFERENCES coach_external_essays(user_id,module,id) ON DELETE CASCADE
);
