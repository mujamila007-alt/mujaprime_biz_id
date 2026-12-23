const noStore = { "Cache-Control": "no-store, max-age=0" };

function reply(body, status = 200, method = "GET") {
  return new Response(method === "HEAD" ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...noStore }
  });
}

function validFirebaseServiceAccount(raw) {
  if (typeof raw !== "string" || !raw.trim()) return false;
  try {
    const value = JSON.parse(raw);
    return Boolean(
      value.project_id &&
      value.client_email &&
      typeof value.private_key === "string" &&
      value.private_key.includes("PRIVATE KEY")
    );
  } catch {
    return false;
  }
}

export async function onRequest({ request, env }) {
  if (!["GET", "HEAD"].includes(request.method)) {
    return reply({ ok: false, error: "Method not allowed" }, 405, request.method);
  }

  const checks = {
    runtime: true,
    d1Binding: Boolean(env.DB),
    d1MemberAuthSchema: false,
    r2Binding: Boolean(env.IMAGES),
    tursoUrl: typeof env.TURSO_DATABASE_URL === "string" &&
      /^libsql:\/\//.test(env.TURSO_DATABASE_URL),
    tursoToken: typeof env.TURSO_AUTH_TOKEN === "string" &&
      env.TURSO_AUTH_TOKEN.length > 20,
    firebaseServiceAccount: validFirebaseServiceAccount(env.FIREBASE_SERVICE_ACCOUNT_JSON),
    authSecret: typeof env.AUTH_SECRET === "string" && env.AUTH_SECRET.length >= 24
  };

  try {
    if (env.DB) {
      const row = await env.DB.prepare(
        "SELECT name FROM sqlite_schema WHERE type = 'table' AND name = ?"
      ).bind("muja_member_auth").first();
      checks.d1MemberAuthSchema = row?.name === "muja_member_auth";
    }
  } catch {
    checks.d1MemberAuthSchema = false;
  }

  try {
    if (env.IMAGES) await env.IMAGES.head("__muja_health_probe__");
  } catch {
    checks.r2Binding = false;
  }

  const missing = Object.entries(checks)
    .filter(([name, ready]) => name !== "runtime" && ready !== true)
    .map(([name]) => name);

  return reply({
    ok: missing.length === 0,
    platform: "cloudflare",
    apiRuntime: "pages-functions",
    checks,
    missing,
    nextAction: missing.length
      ? "Lengkapi binding atau secret yang ditandai missing, lalu deploy ulang. Endpoint ini tidak memanggil Vercel."
      : "Dependensi dasar Cloudflare siap. Lanjutkan migrasi endpoint bisnis dan pengujian data."
  }, missing.length ? 503 : 200, request.method);
}
