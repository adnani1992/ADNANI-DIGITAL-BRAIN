-- Per-user document library; text content only in this release.
CREATE TABLE IF NOT EXISTS documents (
 id TEXT PRIMARY KEY,
 user_id TEXT NOT NULL,
 name TEXT NOT NULL,
 mime_type TEXT NOT NULL DEFAULT 'text/plain',
 content TEXT NOT NULL,
 content_length INTEGER NOT NULL DEFAULT 0,
 created_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%fZ','now'))
);
CREATE INDEX IF NOT EXISTS idx_documents_user_created ON documents(user_id,created_at);
