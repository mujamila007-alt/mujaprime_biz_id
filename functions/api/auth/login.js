import { adminCookie, createAdminToken, verifyAdminCredentials } from "../../_admin-auth.js";
import { throttle } from "../../_throttle.js";
const json = (body, status = 200, headers = {}) => Response.json(body, {
  status, headers: { "Cache-Control": "no-store, max-age=0", ...headers }
});
export async function onRequest({ request, env }) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405, { Allow: "POST" });
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return Response.json({error:"ORIGIN_DENIED"}, {status:403,headers:{"Cache-Control":"no-store"}});
  }
  if (!env.ADMIN_PASSWORD || !env.AUTH_SECRET) {
    return json({ error: "ADMIN_AUTH_NOT_CONFIGURED", message: "Konfigurasi login admin belum lengkap di Cloudflare." }, 503);
  }
  if (!await throttle(env, request, "admin")) return json({ error: "Terlalu banyak percobaan. Tunggu satu menit." }, 429, { "Retry-After": "60" });
  try {
    const raw = await request.text();
    if (raw.length > 8000) return json({ error: "Payload too large" }, 413);
    const body = raw ? JSON.parse(raw) : {};
    const email = String(body.email || env.ADMIN_EMAIL || "admin").trim().toLowerCase();
    const password = String(body.password || "");
    if (!verifyAdminCredentials(env, body.email, password)) {
      return json({ error: "Email atau password admin salah." }, 401);
    }
    const token = await createAdminToken(env, email);
    return json({ ok: true, email }, 200, { "Set-Cookie": adminCookie(token) });
  } catch {
    return json({ error: "Login admin belum dapat diproses." }, 400);
  }
}
