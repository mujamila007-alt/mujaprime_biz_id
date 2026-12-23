const NO_STORE = { "Cache-Control": "no-store, max-age=0" };

function json(body, status = 200) {
  return Response.json(body, { status, headers: NO_STORE });
}

function databaseEndpoint(value) {
  const raw = String(value || "").trim();
  if (!raw) throw new Error("TURSO_DATABASE_URL belum dikonfigurasi.");
  const url = new URL(raw.replace(/^libsql:/i, "https:"));
  if (url.protocol !== "https:" || !url.hostname || url.username || url.password) {
    throw new Error("Format TURSO_DATABASE_URL tidak valid.");
  }
  url.pathname = "/v2/pipeline";
  url.search = "";
  url.hash = "";
  return url.toString();
}

async function executeReadOnly(env, sql) {
  if (!env.TURSO_AUTH_TOKEN) throw new Error("TURSO_AUTH_TOKEN belum dikonfigurasi.");
  const response = await fetch(databaseEndpoint(env.TURSO_DATABASE_URL), {
    method: "POST",
    headers: {
      "Authorization": "Bearer " + env.TURSO_AUTH_TOKEN,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      requests: [
        { type: "execute", stmt: { sql, want_rows: true } },
        { type: "close" }
      ]
    }),
    signal: AbortSignal.timeout(10000)
  });
  if (!response.ok) throw new Error("Turso HTTP " + response.status);
  const payload = await response.json();
  const result = payload?.results?.[0];
  if (result?.type !== "ok") throw new Error("Turso query gagal.");
  const data = result.response?.result;
  const columns = (data?.cols || []).map(column => column.name);
  return (data?.rows || []).map(row =>
    Object.fromEntries(row.map((cell, index) => [columns[index], cell?.value ?? null]))
  );
}

export async function onRequest({ request, env }) {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);

  try {
    const tables = await executeReadOnly(
      env,
      "SELECT name, sql FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
    );
    const details = await Promise.all(tables.map(async table => {
      const name = String(table.name);
      if (!/^[A-Za-z_][A-Za-z0-9_]*$/.test(name)) return { name, schema: null, rowCount: null };
      const countRows = await executeReadOnly(env, 'SELECT COUNT(*) AS row_count FROM "' + name + '"');
      return {
        name,
        schema: String(table.sql || ""),
        rowCount: Number(countRows[0]?.row_count || 0)
      };
    }));
    return json({
      ok: true,
      provider: "turso",
      databaseConfigured: true,
      tableCount: details.length,
      tables: details
    });
  } catch (error) {
    console.error("[db-diagnostic]", error?.message || "connection failed");
    return json({
      ok: false,
      provider: "turso",
      databaseConfigured: Boolean(env.TURSO_DATABASE_URL && env.TURSO_AUTH_TOKEN),
      error: error?.message || "Koneksi database gagal."
    }, 503);
  }
}
