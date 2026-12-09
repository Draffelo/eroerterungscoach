"""Rehearse 0007 on an in-memory copy of a pre-1.9 SQLite backup."""
import argparse
import hashlib
import json
from pathlib import Path
import sqlite3

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("database", type=Path, help="Local SQLite snapshot of 1.8.7")
args = parser.parse_args()
db = sqlite3.connect(":memory:")
with sqlite3.connect(args.database.resolve().as_uri() + "?mode=ro", uri=True) as original:
    original.backup(db)
db.execute("PRAGMA foreign_keys=ON")
tables = [r[0] for r in db.execute("SELECT name FROM sqlite_master WHERE type='table' AND name LIKE 'coach_%' ORDER BY name")]
if "coach_writing_profiles" in tables or "coach_student_profiles" not in tables:
    raise SystemExit("Eine 1.8.7-Kopie nach Migration 0006 und vor 0007 verwenden.")

def digest(table):
    quoted = '"' + table.replace('"', '""') + '"'
    checksum = hashlib.sha256()
    for row in db.execute("SELECT * FROM " + quoted + " ORDER BY rowid"):
        checksum.update(json.dumps(row, ensure_ascii=False, default=lambda b: b.hex()).encode() + b"\n")
    return checksum.digest()

before = {t: digest(t) for t in tables}
sql = (Path(__file__).resolve().parents[1] / "backend/migrations/0007_writing_modules.sql").read_text()
for run in (1, 2):
    db.executescript(sql)
    if any(digest(t) != h for t, h in before.items()):
        raise SystemExit("Abweichende Bestandsdaten nach Durchlauf " + str(run))
    if db.execute("PRAGMA foreign_key_check").fetchone():
        raise SystemExit("Fremdschlüssel prüfen.")
    missing = db.execute("""SELECT count(*) FROM coach_users u LEFT JOIN coach_writing_profiles w ON u.id=w.user_id
         WHERE u.role='student' AND (w.user_id IS NULL OR w.default_module!='argument' OR w.modules!='["argument"]')""").fetchone()[0]
    if missing:
        raise SystemExit("Modulzuordnung unvollständig.")
print(f"{len(tables)} Bestandstabellen, Modulzuordnung und Fremdschlüssel in beiden Durchläufen geprüft.")
