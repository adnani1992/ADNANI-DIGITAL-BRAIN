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
  assert.equal(res.status, 401);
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
        assert.equal(input.max_tokens, 512);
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
  const db = {};
  const valid = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer valid-token" } }), { APP_ACCESS_TOKEN: "valid-token", DB: db });
  assert.equal(valid.status, 200);
  assert.equal((await valid.json()).authenticated, true);
  const invalid = await handleRequest(req("/api/auth/check", { headers: { Authorization: "Bearer wrong" } }), { APP_ACCESS_TOKEN: "valid-token", DB: db });
  assert.equal(invalid.status, 401);
});
