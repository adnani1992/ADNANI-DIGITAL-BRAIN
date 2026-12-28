#!/usr/bin/env python3
"""Apply every D1 migration to a fresh SQLite database and exercise key constraints."""
import sqlite3
from pathlib import Path

root = Path(__file__).resolve().parents[1]
db = sqlite3.connect(":memory:")
db.row_factory = sqlite3.Row
db.execute("PRAGMA foreign_keys = ON")

for migration in sorted((root / "migrations").glob("*.sql")):
    db.executescript(migration.read_text(encoding="utf-8"))

tables = {row["name"] for row in db.execute("SELECT name FROM sqlite_master WHERE type='table'")}
required = {"conversations", "messages", "memories", "tasks", "app_settings", "rate_limits", "users", "user_sessions", "invite_codes", "documents"}
assert required <= tables, f"Missing tables: {required - tables}"

# Legacy rows keep the owner tenant after the account migration.
db.execute("INSERT INTO conversations (id,title,agent_id) VALUES ('legacy-c','legacy','general')")
db.execute("INSERT INTO memories (id,category,content) VALUES ('legacy-m','general','legacy memory')")
db.execute("INSERT INTO tasks (id,type,status) VALUES ('legacy-t','legacy','queued')")
assert db.execute("SELECT user_id FROM conversations WHERE id='legacy-c'").fetchone()[0] == "owner"
assert db.execute("SELECT user_id FROM memories WHERE id='legacy-m'").fetchone()[0] == "owner"
assert db.execute("SELECT user_id FROM tasks WHERE id='legacy-t'").fetchone()[0] == "owner"

# New user-owned documents, tasks, conversations and sessions can be stored.
db.execute("INSERT INTO users (id,username,password_salt,password_hash) VALUES ('u1','کاربر۱','salt','hash')")
db.execute("INSERT INTO user_sessions (id,user_id,token_hash,expires_at) VALUES ('s1','u1','tokenhash','2099-01-01T00:00:00Z')")
db.execute("INSERT INTO documents (id,user_id,name,content,content_length) VALUES ('d1','u1','notes.txt','hello',5)")
db.execute("INSERT INTO tasks (id,type,status,input_json,user_id) VALUES ('t1','project_task','queued','{}','u1')")
assert db.execute("SELECT count(*) FROM documents WHERE user_id='u1'").fetchone()[0] == 1
assert db.execute("SELECT count(*) FROM tasks WHERE user_id='u1'").fetchone()[0] == 1
assert db.execute("SELECT count(*) FROM user_sessions WHERE user_id='u1'").fetchone()[0] == 1

# Cross-tenant document/task access predicates must return no rows.
assert db.execute("SELECT count(*) FROM documents WHERE id='d1' AND user_id='owner'").fetchone()[0] == 0
assert db.execute("SELECT count(*) FROM tasks WHERE id='t1' AND user_id='owner'").fetchone()[0] == 0

print("D1 migration smoke test: PASS (0001-0004, legacy ownership, user records, tenant isolation)")
