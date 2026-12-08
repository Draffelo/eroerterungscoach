-- Additive storage for private didactic knowledge documents.
-- Import the payload separately into D1; never commit private knowledge data.
CREATE TABLE IF NOT EXISTS coach_knowledge_documents (
  version TEXT NOT NULL,
  document_name TEXT NOT NULL,
  payload_json TEXT NOT NULL CHECK(json_valid(payload_json)),
  sha256 TEXT NOT NULL CHECK(length(sha256)=64),
  created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY(version, document_name)
);
