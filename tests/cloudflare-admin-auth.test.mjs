import test from "node:test";
import assert from "node:assert/strict";
import { adminCookie, clearAdminCookie, createAdminToken, readAdminToken, verifyAdminCredentials } from "../functions/_admin-auth.js";

const env = {
  AUTH_SECRET: "test-auth-secret-with-more-than-24-characters",
  ADMIN_EMAIL: "admin@example.com",
  ADMIN_PASSWORD: "test-password-123"
};

test("Cloudflare admin login verifies credentials and issues a compatible signed session", async () => {
  assert.equal(verifyAdminCredentials(env, "admin@example.com", "test-password-123"), true);
  assert.equal(verifyAdminCredentials(env, "wrong@example.com", "test-password-123"), false);
  assert.equal(verifyAdminCredentials(env, "admin@example.com", "wrong"), false);

  const token = await createAdminToken(env, "admin@example.com");
  const request = new Request("https://example.pages.dev/api/auth/session", {
    headers: { Cookie: adminCookie(token).split(";")[0] }
  });
  const session = await readAdminToken(request, env);
  assert.equal(session.email, "admin@example.com");
  assert.ok(session.exp > Math.floor(Date.now() / 1000));
});

test("Cloudflare admin session rejects tampered tokens and missing secrets", async () => {
  const token = await createAdminToken(env, "admin@example.com");
  const tampered = token.slice(0, -1) + (token.endsWith("a") ? "b" : "a");
  const request = new Request("https://example.pages.dev/api/auth/session", {
    headers: { Cookie: "muja_admin_session=" + tampered }
  });
  assert.equal(await readAdminToken(request, env), null);
  assert.equal(await readAdminToken(new Request("https://example.pages.dev"), {}), null);
});

test("Cloudflare admin logout expires the existing admin cookie", () => {
  const cookie = clearAdminCookie();
  assert.match(cookie, /^muja_admin_session=;/);
  assert.match(cookie, /Max-Age=0/);
  assert.match(cookie, /HttpOnly/);
  assert.match(cookie, /Secure/);
});

test("Cloudflare admin session requires canonical cookie serialization", async () => {
  const token = await createAdminToken(env, "admin@example.com");
  for (const suffix of ["=", ".", ".."]) {
    const request = new Request("https://example.pages.dev/api/auth/session", {
      headers: { Cookie: "muja_admin_session=" + token + suffix }
    });
    assert.equal(await readAdminToken(request, env), null);
  }
});
