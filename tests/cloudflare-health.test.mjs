import test from "node:test";
import assert from "node:assert/strict";
import { onRequest } from "../functions/api/health.js";

function env(overrides = {}) {
  return {
    DB: {
      prepare(sql) {
        assert.match(sql, /sqlite_schema/);
        return {
          bind(name) {
            assert.equal(name, "muja_member_auth");
            return { first: async () => ({ name: "muja_member_auth" }) };
          }
        };
      }
    },
    IMAGES: { head: async () => null },
    TURSO_DATABASE_URL: "libsql://example.turso.io",
    TURSO_AUTH_TOKEN: "x".repeat(32),
    FIREBASE_SERVICE_ACCOUNT_JSON: JSON.stringify({
      project_id: "muja-prime",
      client_email: "worker@muja-prime.iam.gserviceaccount.com",
      private_key: "-----BEGIN PRIVATE KEY-----\nplaceholder\n-----END PRIVATE KEY-----"
    }),
    AUTH_SECRET: "a".repeat(32),
    ...overrides
  };
}

test("Cloudflare health reports ready only when every required dependency is present", async () => {
  const response = await onRequest({
    request: new Request("https://example.pages.dev/api/health"),
    env: env()
  });
  const body = await response.json();
  assert.equal(response.status, 200);
  assert.equal(body.ok, true);
  assert.equal(body.platform, "cloudflare");
  assert.equal(body.checks.d1MemberAuthSchema, true);
  assert.deepEqual(body.missing, []);
});

test("Cloudflare health identifies missing dependencies without exposing secrets", async () => {
  const secret = "never-return-this-secret";
  const response = await onRequest({
    request: new Request("https://example.pages.dev/api/health"),
    env: env({ TURSO_AUTH_TOKEN: "", AUTH_SECRET: secret, FIREBASE_SERVICE_ACCOUNT_JSON: "" })
  });
  const body = await response.json();
  const serialized = JSON.stringify(body);
  assert.equal(response.status, 503);
  assert.equal(body.ok, false);
  assert.ok(body.missing.includes("tursoToken"));
  assert.ok(body.missing.includes("firebaseServiceAccount"));
  assert.ok(body.missing.includes("authSecret"));
  assert.equal(serialized.includes(secret), false);
});

test("Cloudflare health is read-only and rejects unsupported methods", async () => {
  let queried = false;
  const response = await onRequest({
    request: new Request("https://example.pages.dev/api/health", { method: "POST" }),
    env: {
      DB: { prepare() { queried = true; throw new Error("must not run"); } }
    }
  });
  assert.equal(response.status, 405);
  assert.equal(queried, false);
});
