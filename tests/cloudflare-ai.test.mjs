import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/ai.js";

test("Cloudflare AI endpoint rejects non-POST requests", async () => {
  const response = await onRequest({
    request: new Request("https://example.pages.dev/api/ai", { method: "GET" }),
    env: {}
  });
  assert.equal(response.status, 405);
});

test("Cloudflare AI endpoint reports missing Groq secret without calling upstream", async () => {
  const response = await onRequest({
    request: new Request("https://example.pages.dev/api/ai", {
      method: "POST",
      headers: { "Content-Type": "application/json", Origin: "https://example.pages.dev" },
      body: JSON.stringify({ messages: [{ role: "user", content: "test" }] })
    }),
    env: {}
  });
  const body = await response.json();
  assert.equal(response.status, 503);
  assert.equal(body.error, "AI_NOT_CONFIGURED");
});
