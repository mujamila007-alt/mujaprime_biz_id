const headers = { "Cache-Control": "no-store, max-age=0" };
function reply(body, status = 200) {
  return Response.json(body, { status, headers });
}
function endpoint(value) {
  const raw = String(value || "").trim();
  if (!raw) throw new Error("TURSO_DATABASE_URL belum diatur.");
  const url = new URL(raw.replace(/^libsql:/i, "https:"));
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("URL Turso tidak valid.");
  url.pathname = "/v2/pipeline"; url.search = ""; url.hash = "";
  return url.toString();
}
async function query(env, sql) {
  if (!env.TURSO_AUTH_TOKEN) throw new Error("TURSO_AUTH_TOKEN belum diatur.");
  const response = await fetch(endpoint(env.TURSO_DATABASE_URL), {
    method: "POST",
    headers: { Authorization: "Bearer " + env.TURSO_AUTH_TOKEN, "Content-Type": "application/json" },
    body: JSON.stringify({ requests: [{ type: "execute", stmt: { sql, want_rows: true } }, { type: "close" }] }),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Turso HTTP " + response.status);
  const payload = await response.json(), result = payload?.results?.[0];
  if (result?.type !== "ok") throw new Error("Turso query tidak berhasil.");
  const data = result.response?.result, cols = (data?.cols || []).map(x => x.name);
  return (data?.rows || []).map(row => Object.fromEntries(row.map((v,i) => [cols[i], v?.value ?? null])));
}
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return reply({ error: "Method not allowed" }, 405);
  try {
    const tables = await query(env, "SELECT name, sql FROM sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name");
    const detail = [];
    for (const table of tables) {
      const name = String(table.name);
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) continue;
      const count = await query(env, 'SELECT COUNT(*) AS n FROM "' + name + '"');
      detail.push({ name, sql: table.sql, rows: Number(count[0]?.n || 0) });
    }
    return reply({ ok: true, database: "turso-production", tables: detail });
  } catch (error) {
    console.error("[temporary-db-audit]", error?.message || "error");
    return reply({ ok: false, error: error?.message || "Audit gagal" }, 503);
  }
}
