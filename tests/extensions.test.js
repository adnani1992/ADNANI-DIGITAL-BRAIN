import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const ext=await readFile(new URL("../src/extensions.js",import.meta.url),"utf8");
const index=await readFile(new URL("../src/index.js",import.meta.url),"utf8");
const migration=await readFile(new URL("../migrations/0004_documents.sql",import.meta.url),"utf8");
test("web search is fixed-host, bounded and returns source URLs",()=>{
 assert.match(ext,/https:\/\/html\.duckduckgo\.com\/html/);
 assert.match(ext,/AbortSignal\.timeout\(10000\)/);
 assert.match(ext,/results\.length<8/);
 assert.match(ext,/parsed\.protocol/);
});
test("document APIs enforce tenant ownership on every read and delete",()=>{
 assert.match(ext,/FROM documents WHERE user_id=\?/);
 assert.match(ext,/WHERE id=\? AND user_id=\?/);
 assert.match(ext,/INSERT INTO documents\(id,user_id/);
 assert.match(migration,/CREATE TABLE IF NOT EXISTS documents/);
 assert.match(migration,/idx_documents_user_created/);
});
test("document content and MIME types are bounded and allowlisted",()=>{
 assert.match(ext,/readBody\(request,120000\)/);
 assert.match(ext,/content=typeof body\.content==="string"\?body\.content:""/);
 assert.match(ext,/content\.length>50000/);
 assert.ok(ext.includes(String.raw`text\/(plain|markdown|csv|xml)`));
});
test("task CRUD is scoped to the current tenant",()=>{
 assert.match(ext,/FROM tasks WHERE user_id=\?/);
 assert.match(ext,/WHERE id=\? AND user_id=\?/);
 assert.match(ext,/INSERT INTO tasks\(id,type,status,input_json,user_id\)/);
});
test("new APIs are wired only after successful authentication",()=>{
 assert.match(index,/import \{ handleExtensions \} from "\.\/extensions\.js"/);
 assert.match(index,/const extensionResponse = await handleExtensions\(request, env, user, userId, db\)/);
});

test("web search has a hashed-IP abuse guard before external fetch",()=>{
 assert.match(index,/consumeRateLimit\(db, request, "web-search", 20, 60000\)/);
});
test("registration and login sessions use the same sortable ISO timestamp format",()=>{
 assert.match(index,/strftime\('%Y-%m-%dT%H:%M:%fZ','now','\+30 days'\)/);
});

test("admin invitation list never exposes invite hashes and supports revocation",()=>{
 assert.match(index,/GET" && path === "\/api\/admin\/invites"/);
 assert.match(index,/SELECT id,max_uses,uses,expires_at,revoked_at,created_at FROM invite_codes/);
 assert.doesNotMatch(index,/SELECT .*token_hash.*FROM invite_codes ORDER BY/);
 assert.match(index,/UPDATE invite_codes SET revoked_at=.*WHERE id=\? AND revoked_at IS NULL/);
 assert.match(index,/inviteRevokeMatch=path\.match\(\/\^\\\/api\\\/admin\\\/invites/);
 assert.match(index,/async function loadAdminInvites\(/);
});

test("user export includes tenant-scoped documents and project tasks",()=>{
 assert.match(index,/documents, tasks\] = await Promise\.all\(\[/);
 assert.match(index,/FROM documents WHERE user_id = \?/);
 assert.match(index,/FROM tasks WHERE user_id = \?/);
 assert.match(index,/version: 2/);
 assert.match(index,/documents: documentRows/);
 assert.match(index,/tasks: taskRows/);
});

test("external search response is read through a bounded streaming reader",()=>{
 assert.match(ext,/async function readLimitedText\(response,maxBytes\)/);
 assert.match(ext,/await readLimitedText\(response,900000\)/);
 assert.match(ext,/await reader\.cancel\(\)/);
});

test("web search UI can hand source URLs and snippets to the assistant for cited synthesis",()=>{
 assert.match(index,/ارسال منابع برای تحلیل دستیار/);
 assert.match(index,/item\.url/);
 assert.match(index,/برای هر ادعا لینک منبع را درج کن/);
});

test("logout and account switching clear the prior user's private workspace",()=>{
 assert.match(index,/function clearWorkspace\(\)/);
 assert.match(index,/function clearMediaStudio\(\)/);
 assert.match(index,/function clearWorkspace\(\)\{clearMediaStudio\(\)/);
 assert.match(index,/activeUserId&&activeUserId!==auth\.user\.id\)clearWorkspace\(\)/);
 assert.match(index,/activeUserId=null;\$\("token"\)\.value="";/);
 assert.match(index,/\$\("inviteOutput"\)\.textContent=""/);
});

test("local media studio supports browser playback and bounded recording without server upload",()=>{
 assert.match(index,/id="mediaFile"/);
 assert.match(index,/id="recordAudio"/);
 assert.match(index,/id="recordVideo"/);
 assert.match(index,/navigator\.mediaDevices\?\.getUserMedia/);
 assert.match(index,/new MediaRecorder\(mediaStream\)/);
 assert.match(index,/mediaBytes>50\*1024\*1024/);
 assert.match(index,/setTimeout\(\(\)=>\{notice\("حداکثر زمان ضبط ۵ دقیقه است\."/);
 assert.doesNotMatch(index,/api\(["']\/api\/media/);
});
