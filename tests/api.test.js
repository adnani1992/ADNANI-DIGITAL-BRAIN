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
