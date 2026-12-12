import { describe, it, before, after } from "node:test";
import assert from "node:assert/strict";
import { createApp, validateString } from "../server.js";

describe("validateString", () => {
  it("rejects non-strings", () => {
    assert.equal(validateString(123, "Idea", 1, 100), "Idea must be a string.");
    assert.equal(validateString(null, "Idea", 1, 100), "Idea must be a string.");
  });

  it("enforces min and max length after trimming", () => {
    assert.equal(validateString("  ab  ", "Idea", 5, 100), "Idea must be at least 5 characters.");
    assert.equal(validateString("a".repeat(11), "Idea", 1, 10), "Idea must be at most 10 characters.");
    assert.equal(validateString("  valid idea  ", "Idea", 5, 50), null);
  });
});

describe("MarketLens Backend API", () => {
  let server;
  let baseUrl;

  before(async () => {
    const app = createApp();
    await new Promise((resolve) => {
      server = app.listen(0, "127.0.0.1", () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it("GET /health returns ok status and env flags", async () => {
    const res = await fetch(`${baseUrl}/health`);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.status, "ok");
    assert.ok(body.timestamp);
    assert.equal(typeof body.env.gemini, "boolean");
    assert.equal(typeof body.env.openrouter, "boolean");
    assert.equal(typeof body.env.tavily, "boolean");
  });

  it("GET / returns running banner", async () => {
    const res = await fetch(`${baseUrl}/`);
    assert.equal(res.status, 200);
    const text = await res.text();
    assert.match(text, /MarketLens Backend Running/);
  });

  it("POST /api/research rejects invalid payloads with 400", async () => {
    const res = await fetch(`${baseUrl}/api/research`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ idea: "short", region: "IN", segment: "B2B" }),
    });
    assert.equal(res.status, 400);
    const body = await res.json();
    assert.match(body.error, /at least 10 characters/);
  });

  it("POST /api/chat rejects missing report or short question with 400", async () => {
    const resShort = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "hi", report: { summary: "x" } }),
    });
    assert.equal(resShort.status, 400);

    const resNoReport = await fetch(`${baseUrl}/api/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ question: "What is the TAM?" }),
    });
    assert.equal(resNoReport.status, 400);
  });
});
