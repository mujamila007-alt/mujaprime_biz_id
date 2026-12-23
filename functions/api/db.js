import { readAdminToken } from "../_admin-auth.js";
import { tursoExecute, validateMujaCollection } from "../_turso.js";

const reply = (status, body) => Response.json(body, {
  status, headers: { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" }
});
const record = v => v !== null && typeof v === "object" && !Array.isArray(v);
function check(ok) { if (!ok) throw new TypeError("Invalid request"); }
function path(field) {
  check(typeof field === "string" && /^[a-zA-Z_][a-zA-Z0-9_]{0,79}$/.test(field));
  return "$." + field;
}

function plan(q, single) {
  check(record(q) && typeof q.collection === "string");
  const args = [validateMujaCollection(q.collection)];
  let sql = "SELECT document_id,data,version FROM muja_documents WHERE collection_name=?";
  const excluded = q.excludeFields ?? [];
  check(Array.isArray(excluded) && excluded.length <= 100);
  excluded.forEach(path);
  if (single) {
    check(typeof q.id === "string" && /^[A-Za-z0-9_.:@+-]{1,220}$/.test(q.id));
    sql += " AND document_id=?";
    args.push(q.id);
  } else {
    const filters = q.filters ?? [];
    check(Array.isArray(filters) && filters.length <= 20);
    for (const f of filters) {
      check(record(f) && f.op === "==");
      const key = path(f.field), v = f.value;
      if (v === null || typeof v === "boolean") {
        sql += " AND json_type(data,?)=?";
        args.push(key, String(v));
      } else {
        const num = typeof v === "number";
        check(typeof v === "string" || (num && Number.isFinite(v) && Math.abs(v) <= Number.MAX_SAFE_INTEGER));
        sql += num ? " AND json_type(data,?) IN ('integer','real')" : " AND json_type(data,?)='text'";
        sql += num ? " AND json_extract(data,?)=CAST(? AS NUMERIC)" : " AND json_extract(data,?)=?";
        args.push(key, key, String(v));
      }
    }
    if (q.orderBy != null) {
      const key = path(q.orderBy.field);
      check(["asc","desc",undefined].includes(q.orderBy.direction));
      const dir = q.orderBy.direction === "desc" ? " DESC" : " ASC";
      sql += " AND json_type(data,?) IS NOT NULL ORDER BY json_extract(data,?)" + dir + ",document_id" + dir;
      args.push(key,key);
    } else sql += " ORDER BY document_id";
    const limit = q.limit ?? 5000;
    check(Number.isSafeInteger(limit) && limit > 0);
    sql += " LIMIT CAST(? AS INTEGER)";
    args.push(String(Math.min(limit,5000)));
  }
  return { sql, args, excluded };
}

function decode(result, excluded) {
  const rows = result?.response?.result?.rows;
  check(result?.type === "ok" && result.response.type === "execute" && Array.isArray(rows));
  return rows.map(([id, raw, rev]) => {
    check(id.type === "text" && raw.type === "text" && rev.type === "integer");
    const data = JSON.parse(raw.value), version = Number(rev.value);
    check(record(data) && typeof id.value === "string" && Number.isSafeInteger(version) && version > 0);
    for (const key of excluded) delete data[key];
    return { id:id.value, data, version, exists:true };
  });
}

// Test-only bindings. Never inherit production credentials or fall back to another store.
export async function onRequest({request, env}) {
  const url = new URL(request.url);
  if (env.MP_DB_TEST_HOST !== url.hostname || !url.hostname.endsWith(".mujaprime-biz-id.pages.dev")
      || !env.MP_TEST_TURSO_URL || !env.MP_TEST_TURSO_TOKEN || !env.MP_TEST_AUTH_SECRET) {
    return reply(503,{code:"DB_PREVIEW_DISABLED"});
  }
  if (request.method !== "POST") return reply(405,{code:"POST_REQUIRED"});
  if (request.headers.get("Origin") !== url.origin) return reply(403,{code:"ORIGIN_DENIED"});
  if (!await readAdminToken(request,{AUTH_SECRET:env.MP_TEST_AUTH_SECRET})) return reply(401,{code:"ADMIN_REQUIRED"});
  if (request.headers.get("Content-Type")?.split(";")[0].trim() !== "application/json") return reply(415,{code:"JSON_REQUIRED"});
  let q, plans;
  try {
    const reader = request.body.getReader(), decoder = new TextDecoder("utf-8",{fatal:true});
    let size = 0, body = "";
    for (;;) {
      const {done,value} = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 65536) { void reader.cancel(); return reply(413,{code:"BODY_TOO_LARGE"}); }
      body += decoder.decode(value,{stream:true});
    }
    q = JSON.parse(body + decoder.decode());
    check(record(q) && typeof q.action === "string");
    if (!["getDoc","query","multiQuery"].includes(q.action)) return reply(501,{code:"ACTION_NOT_MIGRATED"});
    if (q.dashboardSnapshot) return reply(501,{code:"SNAPSHOT_NOT_MIGRATED"});
    const items = q.action === "multiQuery" ? q.queries : [q];
    check(Array.isArray(items) && items.length > 0 && items.length <= 12);
    plans = items.map(item => plan(item,q.action === "getDoc"));
  } catch { return reply(400,{code:"INVALID_QUERY"}); }
  try {
    const results = await tursoExecute({
      TURSO_DATABASE_URL:env.MP_TEST_TURSO_URL, TURSO_AUTH_TOKEN:env.MP_TEST_TURSO_TOKEN
    },plans);
    const groups = plans.map((p,i) => ({docs:decode(results[i],p.excluded)}));
    if (q.action === "multiQuery") return reply(200,{results:groups});
    if (q.action === "query") return reply(200,groups[0]);
    return reply(200,{doc:groups[0].docs[0] ?? {id:q.id,exists:false}});
  } catch { return reply(503,{code:"DB_UNAVAILABLE"}); }
}
