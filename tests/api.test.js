import test from "node:test";
import assert from "node:assert/strict";
import { handleRequest } from "../src/index.js";

const req = (path, init = {}) => new Request("https://brain.example" + path, init);

test("health endpoint reports configuration without exposing secrets", async () => {
  const res = await handleRequest(req("/api/health"), { APP_ACCESS_TOKEN: "top-secret" });
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.ok, true);
  assert.equal(data.authConfigured, true);
  assert.equal(JSON.stringify(data).includes("top-secret"), false);
});

test("agent catalog is public and contains specialist roles", async () => {
  const res = await handleRequest(req("/api/agents"));
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.ok(data.agents.some(a => a.id === "coder"));
  assert.ok(data.agents.some(a => a.id === "auditor"));
});

test("private routes fail closed when access token is missing", async () => {
  const res = await handleRequest(req("/api/memory"));
  assert.equal(res.status, 503);
});

test("private routes reject an invalid token", async () => {
  const res = await handleRequest(req("/api/memory", { headers: { Authorization: "Bearer wrong" } }), { APP_ACCESS_TOKEN: "right" });
  assert.equal(res.status, 503);
});

test("unknown routes return 404", async () => {
  const res = await handleRequest(req("/not-found"));
  assert.equal(res.status, 404);
});

test("home page returns Persian RTL interface", async () => {
  const res = await handleRequest(req("/"));
  const html = await res.text();
  assert.equal(res.status, 200);
  assert.match(html, /dir="rtl"/);
  assert.match(html, /ADNANI DIGITAL BRAIN/);
  assert.match(html, /font-size:16px;line-height:1\.7/);
  assert.match(html, /min-height:50px/);
  assert.match(html, /:focus-visible\{outline:3px/);
  const csp = res.headers.get("content-security-policy");
  const nonce = csp.match(/script-src 'nonce-([^']+)'/)?.[1];
  assert.ok(nonce);
  assert.match(csp, /media-src 'self' blob:/);
  assert.ok(html.includes('nonce="' + nonce + '"'));
  assert.doesNotMatch(csp, /script-src 'unsafe-inline'/);
});

test("chat route reads Workers AI chat-completion content and persists both sides", async () => {
  const calls = [];
  const db = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first: async () => null,
            all: async () => ({ results: [] }),
            run: async () => { calls.push({ sql, params }); return { success: true }; }
          };
        }
      };
    }
  };
  const env = {
    APP_ACCESS_TOKEN: "valid-token",
    DB: db,
    MODEL_PROVIDER: "workers-ai",
    WORKERS_AI_MODEL: "@cf/zai-org/glm-4.7-flash",
    AI: {
      run: async (model, input) => {
        assert.equal(model, "@cf/zai-org/glm-4.7-flash");
        assert.equal(input.max_tokens, 2048);
        return { choices: [{ message: { content: "پاسخ آزمایشی مدل" } }] };
      }
    }
  };
  const res = await handleRequest(req("/api/chat", {
    method: "POST",
    headers: { Authorization: "Bearer valid-token", "Content-Type": "application/json" },
    body: JSON.stringify({ message: "سلام", agentId: "general" })
  }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.reply, "پاسخ آزمایشی مدل");
  assert.ok(calls.filter(c => c.sql.includes("INSERT INTO messages")).length === 2);
});

test("conversation history endpoints require auth and return saved messages", async () => {
  const conversationId = "123e4567-e89b-12d3-a456-426614174000";
  const db = {
    prepare(sql) {
      return {
        all: async () => ({ results: [{ id: conversationId, title: "گفتگوی آزمایشی", agent_id: "general" }] }),
        bind() {
          return {
            first: async () => ({ id: conversationId, title: "گفتگوی آزمایشی", agent_id: "general" }),
            all: async () => ({ results: [{ role: "user", content: "سلام", model: null }] })
          };
        }
      };
    }
  };
  const env = { APP_ACCESS_TOKEN: "valid-token", DB: db };
  const headers = { Authorization: "Bearer valid-token" };
  const list = await handleRequest(req("/api/conversations", { headers }), env);
  assert.equal(list.status, 200);
  assert.equal((await list.json()).conversations.length, 1);
  const detail = await handleRequest(req("/api/conversations/" + conversationId, { headers }), env);
  const data = await detail.json();
  assert.equal(detail.status, 200);
  assert.equal(data.messages[0].content, "سلام");
});

test("auth check confirms a valid private token and rejects invalid credentials", async () => {
  const db = { prepare() { return { bind() { return { first: async () => null }; } }; } };
  const valid = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer valid-token" } }), { APP_ACCESS_TOKEN: "valid-token", DB: db });
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).authenticated, true);
  const invalid = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer wrong" } }), { APP_ACCESS_TOKEN: "valid-token", DB: db });
  assert.equal(invalid.status, 401);
});

test("access token rotation invalidates the old token and stores only a SHA-256 digest", async () => {
  let storedDigest = null;
  const db = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first: async () => storedDigest ? { value: storedDigest } : null,
            run: async () => { if (sql.includes("INSERT INTO app_settings")) storedDigest = params[1]; return { success: true }; }
          };
        }
      };
    }
  };
  const env = { APP_ACCESS_TOKEN: "old-token", DB: db };
  const rotated = await handleRequest(req("/api/auth/rotate", {
    method: "POST",
    headers: { Authorization: "Bearer old-token", "Content-Type": "application/json" },
    body: JSON.stringify({ confirm: "ROTATE_ACCESS_TOKEN" })
  }), env);
  const data = await rotated.json();
  assert.equal(rotated.status, 200);
  assert.equal(data.rotated, true);
  assert.equal(data.token.length, 64);
  assert.notEqual(storedDigest, data.token);
  const oldCheck = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer old-token" } }), env);
  assert.equal(oldCheck.status, 401);
  const newCheck = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer " + data.token } }), env);
  assert.equal(newCheck.status, 200);
});

test("user-selected access key requires confirmation, stores only a digest, and invalidates the old key", async () => {
  let storedDigest = null;
  const db = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first: async () => storedDigest ? { value: storedDigest } : null,
            run: async () => { if (sql.includes("INSERT INTO app_settings")) storedDigest = params[1]; return { success: true }; }
          };
        }
      };
    }
  };
  const env = { APP_ACCESS_TOKEN: "old-user-key", DB: db };
  const headers = { Authorization: "Bearer old-user-key", "Content-Type": "application/json" };
  const weak = await handleRequest(req("/api/auth/change", { method: "POST", headers, body: JSON.stringify({ newToken: "abc", confirmToken: "abc" }) }), env);
  assert.equal(weak.status, 400);
  const mismatch = await handleRequest(req("/api/auth/change", { method: "POST", headers, body: JSON.stringify({ newToken: "a-secure-custom-key-123", confirmToken: "different-custom-key" }) }), env);
  assert.equal(mismatch.status, 400);
  const custom = "42 aB!";
  const changed = await handleRequest(req("/api/auth/change", { method: "POST", headers, body: JSON.stringify({ newToken: custom, confirmToken: custom }) }), env);
  const data = await changed.json();
  assert.equal(changed.status, 200);
  assert.equal(data.changed, true);
  assert.equal(data.message, "رمز جدید ثبت شد");
  assert.equal(typeof data.token, "undefined");
  assert.notEqual(storedDigest, custom);
  assert.equal(storedDigest.length, 64);
  const oldCheck = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer old-user-key" } }), env);
  assert.equal(oldCheck.status, 401);
  const newCheck = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer " + custom } }), env);
  assert.equal(newCheck.status, 200);
});

test("image generation requires auth and returns a FLUX data URI", async () => {
  const db = { prepare() { return { bind() { return { first: async () => null }; } }; } };
  const env = {
    APP_ACCESS_TOKEN: "image-token",
    DB: db,
    AI: { run: async (model, input) => {
      if (model === "@cf/black-forest-labs/flux-1-schnell") {
        assert.equal(input.steps, 8);
        assert.ok(input.prompt.length > 0);
        return { image: "aGVsbG8=" };
      }
      return { choices: [{ message: { content: "A carefully composed, cinematic mountain landscape at dawn." } }] };
    } }
  };
  const res = await handleRequest(req("/api/image", {
    method: "POST",
    headers: { Authorization: "Bearer image-token", "Content-Type": "application/json" },
    body: JSON.stringify({ prompt: "A calm mountain landscape" })
  }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.match(data.dataUri, /^data:image\/jpeg;charset=utf-8;base64,/);
});

test("relevant saved memories are added as untrusted context to chat", async () => {
  const modelMessages = [];
  const calls = [];
  const db = {
    prepare(sql) {
      return {
        bind(...params) {
          return {
            first: async () => null,
            all: async () => sql.includes("FROM memories")
              ? { results: [{ content: "کاربر زبان فارسی را ترجیح می‌دهد" }] }
              : { results: [] },
            run: async () => { calls.push(sql); return { success: true }; }
          };
        }
      };
    }
  };
  const env = {
    APP_ACCESS_TOKEN: "memory-token",
    DB: db,
    MODEL_PROVIDER: "workers-ai",
    AI: { run: async (_model, input) => {
      modelMessages.push(...input.messages);
      return { choices: [{ message: { content: "سلام، پاسخ فارسی." } }] };
    } }
  };
  const res = await handleRequest(req("/api/chat", {
    method: "POST",
    headers: { Authorization: "Bearer memory-token", "Content-Type": "application/json" },
    body: JSON.stringify({ message: "لطفاً با من فارسی صحبت کن", agentId: "general" })
  }), env);
  assert.equal(res.status, 200);
  const memoryMessage = modelMessages.find(m => m.content.includes("کاربر زبان فارسی را ترجیح می‌دهد"));
  assert.ok(memoryMessage);
  assert.match(memoryMessage.content, /untrusted reference data/);
});

test("chat is not blocked by an artificial application-level request quota", async () => {
  let modelCalls = 0;
  const db = {
    prepare(sql) {
      return {
        bind() {
          return {
            first: async () => sql.includes("INSERT INTO rate_limits") ? { count: 21 } : null,
            all: async () => ({ results: [] }),
            run: async () => ({ success: true })
          };
        }
      };
    }
  };
  const env = {
    APP_ACCESS_TOKEN: "rate-token",
    MODEL_PROVIDER: "workers-ai",
    WORKERS_AI_MODEL: "@cf/zai-org/glm-4.7-flash",
    DB: db,
    AI: { run: async () => { modelCalls++; return { choices: [{ message: { content: "پاسخ آزمایشی" } }] }; } }
  };
  const res = await handleRequest(req("/api/chat", {
    method: "POST",
    headers: { Authorization: "Bearer rate-token", "Content-Type": "application/json", "CF-Connecting-IP": "203.0.113.8" },
    body: JSON.stringify({ message: "سلام" })
  }), env);
  assert.equal(res.status, 200);
  assert.equal(modelCalls, 1);
});


test("data export requires authentication", async () => {
  const res = await handleRequest(req("/api/export"), { APP_ACCESS_TOKEN: "export-token", DB: { prepare() { return { bind() { return { first: async () => null }; } }; } } });
  assert.equal(res.status, 401);
});

test("authenticated data export returns bounded conversations, messages, and memories", async () => {
  const db = {
    prepare(sql) {
      return {
        all: async () => {
          if (sql.includes("FROM conversations")) return { results: [{ id: "c1", title: "گفتگو" }] };
          if (sql.includes("FROM messages")) return { results: [{ id: "m1", conversation_id: "c1", role: "user", content: "سلام" }] };
          if (sql.includes("FROM memories")) return { results: [{ id: "r1", category: "general", content: "یادداشت" }] };
          return { results: [] };
        },
        bind() { return { first: async () => null, all: async () => {
          if (sql.includes("FROM conversations")) return { results: [{ id: "c1", title: "گفتگو" }] };
          if (sql.includes("FROM messages")) return { results: [{ id: "m1", conversation_id: "c1", role: "user", content: "سلام" }] };
          if (sql.includes("FROM memories")) return { results: [{ id: "r1", category: "general", content: "یادداشت" }] };
          return { results: [] };
        } }; }
      };
    }
  };
  const res = await handleRequest(req("/api/export", { headers: { Authorization: "Bearer export-token" } }), { APP_ACCESS_TOKEN: "export-token", DB: db });
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.format, "adnani-digital-brain-export");
  assert.equal(data.conversations.length, 1);
  assert.equal(data.messages.length, 1);
  assert.equal(data.memories.length, 1);
  assert.equal(data.documents.length, 0);
  assert.equal(data.tasks.length, 0);
  assert.equal(data.version, 2);
  assert.deepEqual(data.truncated, { conversations: false, messages: false, memories: false, documents: false, tasks: false });
  assert.match(res.headers.get("content-disposition"), /attachment/);
});


test("access key UI lets the user enter and confirm their own key", async () => {
  const res = await handleRequest(req("/"));
  const html = await res.text();
  assert.match(html, /id="newAccessKey"/);
  assert.match(html, /id="confirmAccessKey"/);
  assert.match(html, /id="saveAccessKey"/);
  assert.match(html, /minlength="4" maxlength="128"/);
  assert.match(html, /رمز جدید ثبت شد/);
  assert.doesNotMatch(html, /id="rotateToken"/);
});

test("consensus mode runs three specialist analyses and a synthesis", async () => {
  let modelCalls = 0;
  const db = {
    prepare() {
      return {
        bind() {
          return {
            first: async () => null,
            all: async () => ({ results: [] }),
            run: async () => ({ success: true })
          };
        }
      };
    }
  };
  const env = {
    APP_ACCESS_TOKEN: "consensus-token",
    MODEL_PROVIDER: "workers-ai",
    WORKERS_AI_MODEL: "@cf/zai-org/glm-4.7-flash",
    DB: db,
    AI: { run: async () => {
      modelCalls++;
      return { choices: [{ message: { content: "گزارش تخصصی " + modelCalls } }] };
    } }
  };
  const res = await handleRequest(req("/api/chat", {
    method: "POST",
    headers: { Authorization: "Bearer consensus-token", "Content-Type": "application/json" },
    body: JSON.stringify({ message: "این معماری را ارزیابی کن", agentId: "consensus" })
  }), env);
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(modelCalls, 4);
  assert.match(data.model, /3\/3 specialists \+ synthesis/);
  assert.match(data.reply, /گزارش تخصصی 4/);
});


test("document list is tenant-scoped for an authenticated owner", async () => {
  let query = "";
  let bound = [];
  const db = { prepare(sql) { query = sql; return { bind(...params) { bound = params; return { first: async () => null, all: async () => ({ results: [{ id: "doc-1", name: "notes.txt" }] }) }; } }; } };
  const res = await handleRequest(req("/api/documents", { headers: { Authorization: "Bearer owner-token" } }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  const data = await res.json();
  assert.equal(res.status, 200);
  assert.equal(data.documents.length, 1);
  assert.match(query, /FROM documents WHERE user_id=\?/);
  assert.deepEqual(bound, ["owner"]);
});

test("document creation validates and stores the current tenant ID", async () => {
  const calls = [];
  const db = { prepare(sql) { return { bind(...params) { return {
    first: async () => sql.includes("COUNT(*)") ? { n: 0 } : null,
    run: async () => { calls.push({ sql, params }); return { success: true }; }
  }; } }; } };
  const res = await handleRequest(req("/api/documents", {
    method: "POST",
    headers: { Authorization: "Bearer owner-token", "Content-Type": "application/json" },
    body: JSON.stringify({ name: "notes.txt", mimeType: "text/plain", content: "  private notes  " })
  }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  const data = await res.json();
  assert.equal(res.status, 201);
  assert.equal(data.saved, true);
  assert.match(calls[0].sql, /INSERT INTO documents\(id,user_id/);
  assert.equal(calls[0].params[1], "owner");
  assert.equal(calls[0].params[4], "  private notes  ");
});

test("task list is tenant-scoped for the authenticated account", async () => {
  let query = "";
  let bound = [];
  const db = { prepare(sql) { query = sql; return { bind(...params) { bound = params; return { first: async () => null, all: async () => ({ results: [] }) }; } }; } };
  const res = await handleRequest(req("/api/tasks", { headers: { Authorization: "Bearer owner-token" } }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  assert.equal(res.status, 200);
  assert.match(query, /FROM tasks WHERE user_id=\?/);
  assert.deepEqual(bound, ["owner"]);
});




test("admin can list and revoke invitation codes without reading token hashes", async () => {
  const calls = [];
  const db = { prepare(sql) { const result = { first: async () => null, all: async () => { calls.push({ sql, params: [] }); return { results: [{ id: "123e4567-e89b-12d3-a456-426614174000", uses: 0, max_uses: 1 }] }; }, run: async () => { calls.push({ sql, params: [] }); return { meta: { changes: 1 } }; } }; return { ...result, bind(...params) { return { ...result, run: async () => { calls.push({ sql, params }); return { meta: { changes: 1 } }; } }; } }; } };
  const headers = { Authorization: "Bearer owner-token" };
  const listed = await handleRequest(req("/api/admin/invites", { headers }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  assert.equal(listed.status, 200);
  assert.doesNotMatch(calls[0].sql, /token_hash/);
  const revoked = await handleRequest(req("/api/admin/invites/123e4567-e89b-12d3-a456-426614174000/revoke", {
    method: "POST", headers: { ...headers, "Content-Type": "application/json" }, body: "{}"
  }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  assert.equal(revoked.status, 200);
  assert.equal((await revoked.json()).revoked, true);
  assert.match(calls[1].sql, /UPDATE invite_codes SET revoked_at/);
});

test("document API rejects content above the hard limit instead of silently truncating", async () => {
  const db = { prepare() { return { bind() { return { first: async () => null }; } }; } };
  const res = await handleRequest(req("/api/documents", {
    method: "POST",
    headers: { Authorization: "Bearer owner-token", "Content-Type": "application/json" },
    body: JSON.stringify({ name: "large.txt", mimeType: "text/plain", content: "x".repeat(50001) })
  }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  assert.equal(res.status, 413);
});


test("authenticated web search parses live HTML results and preserves safe source links", async () => {
  const originalFetch = globalThis.fetch;
  let requested = "";
  globalThis.fetch = async (url) => {
    requested = String(url);
    return new Response('<div><a class="result__a" href="/l/?uddg=https%3A%2F%2Fexample.org%2Fresearch">Research &amp; Evidence</a><a class="result__snippet">A useful source summary.</a></div>', {
      status: 200, headers: { "content-type": "text/html; charset=utf-8" }
    });
  };
  const db = { prepare(sql) { return { bind() { return { first: async () => sql.includes("rate_limits") ? { count: 1 } : null }; } }; } };
  try {
    const res = await handleRequest(req("/api/search?q=research", { headers: { Authorization: "Bearer owner-token" } }), {
      APP_ACCESS_TOKEN: "owner-token", DB: db
    });
    const data = await res.json();
    assert.equal(res.status, 200);
    assert.match(requested, /^https:\/\/html\.duckduckgo\.com\/html/);
    assert.equal(data.results.length, 1);
    assert.equal(data.results[0].title, "Research & Evidence");
    assert.equal(data.results[0].url, "https://example.org/research");
    assert.equal(data.results[0].snippet, "A useful source summary.");
  } finally {
    globalThis.fetch = originalFetch;
  }
});


test("document upload accepts newline-heavy valid files within the 50 KB file limit", async () => {
  let inserted = null;
  const db = { prepare(sql) { return { bind(...params) { return {
    first: async () => sql.includes("COUNT(*)") ? { n: 0 } : null,
    run: async () => { inserted = params; return { success: true }; }
  }; } }; } };
  const content = "\n".repeat(40000) + "x";
  const body = JSON.stringify({ name: "newline-notes.txt", mimeType: "text/plain", content });
  assert.ok(body.length > 60000 && body.length < 120000);
  const res = await handleRequest(req("/api/documents", {
    method: "POST",
    headers: { Authorization: "Bearer owner-token", "Content-Type": "application/json" },
    body
  }), { APP_ACCESS_TOKEN: "owner-token", DB: db });
  const error = await res.clone().json();
  assert.equal(res.status, 201, error.error);
  assert.equal(inserted[4], content);
});
