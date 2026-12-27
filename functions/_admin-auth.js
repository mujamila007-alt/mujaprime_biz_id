const COOKIE = "muja_admin_session";
const AGE = 12 * 60 * 60;

function bytesToBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function base64UrlToBytes(value) {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized + "=".repeat((4 - normalized.length % 4) % 4));
  return Uint8Array.from(binary, char => char.charCodeAt(0));
}
function parseCookies(header = "") {
  const result = {};
  for (const part of String(header).split(";")) {
    const index = part.indexOf("=");
    if (index < 0) continue;
    try { result[part.slice(0, index).trim()] = decodeURIComponent(part.slice(index + 1).trim()); } catch {}
  }
  return result;
}
function secret(env) {
  if (typeof env.AUTH_SECRET !== "string" || env.AUTH_SECRET.length < 24) {
    throw new Error("AUTH_SECRET belum dikonfigurasi dengan benar.");
  }
  return env.AUTH_SECRET;
}
async function key(env) {
  return crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret(env)),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign", "verify"]
  );
}
export async function createAdminToken(env, email) {
  const payload = {
    email: String(email || env.ADMIN_EMAIL || "admin").trim().toLowerCase(),
    exp: Math.floor(Date.now() / 1000) + AGE
  };
  const body = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  const signature = await crypto.subtle.sign("HMAC", await key(env), new TextEncoder().encode(body));
  return body + "." + bytesToBase64Url(new Uint8Array(signature));
}
export async function readAdminToken(request, env) {
  try {
    const token = parseCookies(request.headers.get("Cookie") || "")[COOKIE];
    if (!token) return null;
    const [body, signature, extra] = token.split(".");
    if (!body || !signature || extra !== undefined) return null;
    // Accept only the exact unpadded Base64URL format emitted by createAdminToken.
    const signatureBytes = base64UrlToBytes(signature);
    if (bytesToBase64Url(signatureBytes) !== signature) return null;
    const valid = await crypto.subtle.verify(
      "HMAC", await key(env), signatureBytes, new TextEncoder().encode(body)
    );
    if (!valid) return null;
    const payload = JSON.parse(new TextDecoder().decode(base64UrlToBytes(body)));
    if (!payload.exp || payload.exp < Math.floor(Date.now() / 1000) || !payload.email) return null;
    return payload;
  } catch { return null; }
}
export function adminCookie(token) {
  return `${COOKIE}=${encodeURIComponent(token)}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=${AGE}`;
}
export function clearAdminCookie() {
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0`;
}
function constantTimeEqual(left, right) {
  const a = new TextEncoder().encode(String(left));
  const b = new TextEncoder().encode(String(right));
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a[i] ^ b[i];
  return mismatch === 0;
}
export function verifyAdminCredentials(env, email, password) {
  const expectedPassword = env.ADMIN_PASSWORD || "";
  const expectedEmail = String(env.ADMIN_EMAIL || "").trim().toLowerCase();
  if (!expectedPassword || !constantTimeEqual(password || "", expectedPassword)) return false;
  if (expectedEmail && email && String(email).trim().toLowerCase() !== expectedEmail) return false;
  return true;
}
export { AGE, COOKIE };
