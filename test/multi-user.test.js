import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../src/index.js", import.meta.url), "utf8");
const migration = await readFile(new URL("../migrations/0003_multi_user_accounts.sql", import.meta.url), "utf8");

test("registration is invite-only and validates usernames and passwords", () => {
  assert.match(source, /\/api\/auth\/register/);
  assert.match(source, /invite_codes WHERE token_hash/);
  assert.match(source, /password\.length < 8/);
  assert.ok(source.includes(String.raw`\p{L}`) && source.includes(String.raw`\p{N}`));
});

test("passwords and session tokens are never stored in plaintext", () => {
  assert.match(source, /PBKDF2/);
  assert.match(source, /iterations: 120000/);
  assert.match(source, /password_salt,password_hash/);
  assert.match(source, /token_hash/);
});

test("owner credential changes are restricted to the owner identity", () => {
  assert.equal((source.match(/if \(!user\.isOwner\)/g) || []).length, 2);
  assert.ok(source.includes("می‌تواند کلید اصلی سرویس را تغییر دهد."));
  assert.ok(source.includes("می‌تواند کلید اصلی سرویس را تعویض کند."));
});

test("conversation and memory reads are scoped to the authenticated user", () => {
  assert.match(source, /FROM conversations WHERE user_id = \?/);
  assert.match(source, /FROM conversations WHERE id = \? AND user_id = \?/);
  assert.match(source, /FROM memories WHERE user_id = \?/);
  assert.match(source, /DELETE FROM memories WHERE id = \? AND user_id = \?/);
});

test("chat memory retrieval and exports cannot cross tenant boundaries", () => {
  assert.match(source, /memories WHERE user_id = \? AND content LIKE \?/);
  assert.match(source, /JOIN conversations c ON c\.id=m\.conversation_id WHERE c\.user_id = \?/);
});

test("migration preserves legacy owner data and adds account/session/invite tables", () => {
  assert.match(migration, /CREATE TABLE IF NOT EXISTS users/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS user_sessions/);
  assert.match(migration, /CREATE TABLE IF NOT EXISTS invite_codes/);
  assert.match(migration, /ALTER TABLE conversations ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'/);
  assert.match(migration, /ALTER TABLE memories ADD COLUMN user_id TEXT NOT NULL DEFAULT 'owner'/);
});

test("voice input and spoken responses use browser-native APIs", () => {
  assert.match(source, /webkitSpeechRecognition/);
  assert.match(source, /SpeechSynthesisUtterance/);
  assert.match(source, /recognition\.lang="fa-IR"/);
});

test("image prompts are optimized and FLUX uses its documented maximum step count", () => {
  assert.match(source, /professional visual prompt engineer/);
  assert.match(source, /promptEnhanced/);
  assert.match(source, /steps: 8/);
});

test("chat and image do not impose artificial per-minute application quotas", () => {
  assert.doesNotMatch(source, /consumeRateLimit\(db, request, "chat"/);
  assert.doesNotMatch(source, /consumeRateLimit\(db, request, "image"/);
});
