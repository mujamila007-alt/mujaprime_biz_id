import { readAdminToken } from "../_admin-auth.js";
import { tursoExecute } from "../_turso.js";

const COLLECTIONS = ["products", "collection_items"];
const noStore = { "Cache-Control": "no-store, max-age=0" };

function decodeFirestoreValue(value) {
  if (!value || typeof value !== "object") return null;
  if ("nullValue" in value) return null;
  if ("stringValue" in value) return value.stringValue;
  if ("booleanValue" in value) return value.booleanValue;
  if ("integerValue" in value) return Number(value.integerValue);
  if ("doubleValue" in value) return Number(value.doubleValue);
  if ("timestampValue" in value) return { __mujaType: "timestamp", iso: value.timestampValue };
  if ("referenceValue" in value) return value.referenceValue;
  if ("bytesValue" in value) return value.bytesValue;
  if ("geoPointValue" in value) return value.geoPointValue;
  if ("arrayValue" in value) return (value.arrayValue.values || []).map(decodeFirestoreValue);
  if ("mapValue" in value) return decodeFirestoreFields(value.mapValue.fields || {});
  return null;
}

function decodeFirestoreFields(fields) {
  return Object.fromEntries(Object.entries(fields).map(([key, value]) => [key, decodeFirestoreValue(value)]));
}

function parseAccount(env) {
  if (env.FIREBASE_SERVICE_ACCOUNT_JSON) {
    const account = JSON.parse(env.FIREBASE_SERVICE_ACCOUNT_JSON);
    return {
      projectId: account.project_id,
      clientEmail: account.client_email,
      privateKey: account.private_key,
      tokenUri: account.token_uri || "https://oauth2.googleapis.com/token"
    };
  }
  if (env.FIREBASE_PROJECT_ID && env.FIREBASE_CLIENT_EMAIL && env.FIREBASE_PRIVATE_KEY) {
    return {
      projectId: env.FIREBASE_PROJECT_ID,
      clientEmail: env.FIREBASE_CLIENT_EMAIL,
      privateKey: String(env.FIREBASE_PRIVATE_KEY).replace(/\\n/g, "\n"),
      tokenUri: "https://oauth2.googleapis.com/token"
    };
  }
  throw new Error("Kredensial Firebase produksi belum dikonfigurasi di Cloudflare.");
}

function base64url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\\+/g, "-").replace(/\\//g, "_").replace(/=+$/g, "");
}

function pemBytes(pem) {
  const raw = atob(String(pem).replace(/-----BEGIN PRIVATE KEY-----|-----END PRIVATE KEY-----|\\s/g, ""));
  return Uint8Array.from(raw, char => char.charCodeAt(0));
}

async function googleToken(account) {
  const now = Math.floor(Date.now() / 1000);
  const header = base64url(new TextEncoder().encode(JSON.stringify({ alg: "RS256", typ: "JWT" })));
  const claim = base64url(new TextEncoder().encode(JSON.stringify({
    iss: account.clientEmail,
    scope: "https://www.googleapis.com/auth/datastore",
    aud: account.tokenUri,
    iat: now,
    exp: now + 900
  })));
  const input = header + "." + claim;
  const key = await crypto.subtle.importKey(
    "pkcs8", pemBytes(account.privateKey),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"]
  );
  const signature = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", key, new TextEncoder().encode(input));
  const response = await fetch(account.tokenUri, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: input + "." + base64url(new Uint8Array(signature))
    }),
    signal: AbortSignal.timeout(12000)
  });
  if (!response.ok) throw new Error("Google OAuth HTTP " + response.status);
  const result = await response.json();
  if (!result.access_token) throw new Error("Google OAuth tidak mengembalikan access token.");
  return result.access_token;
}

async function readCollection(projectId, collection, token) {
  const documents = [];
  let pageToken = "";
  let pages = 0;
  do {
    const url = new URL(
      "https://firestore.googleapis.com/v1/projects/" +
      encodeURIComponent(projectId) +
      "/databases/(default)/documents/" + collection
    );
    url.searchParams.set("pageSize", "1000");
    if (pageToken) url.searchParams.set("pageToken", pageToken);
    const response = await fetch(url, {
      headers: { Authorization: "Bearer " + token },
      signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error("Firestore " + collection + " HTTP " + response.status);
    const result = await response.json();
    for (const document of result.documents || []) {
      const id = String(document.name || "").split("/").pop();
      if (!id || id.length > 220) throw new Error("Document ID katalog tidak valid.");
      documents.push({ id, data: decodeFirestoreFields(document.fields || {}) });
    }
    pageToken = result.nextPageToken || "";
    if (++pages > 100) throw new Error("Batas halaman Firestore terlampaui.");
  } while (pageToken);
  return documents;
}

async function ensureTargetTable(env) {
  await tursoExecute(env, [{
    sql: `CREATE TABLE IF NOT EXISTS catalog_source_documents (
      collection_name TEXT NOT NULL CHECK(collection_name IN ('products','collection_items')),
      document_id TEXT NOT NULL,
      data_json TEXT NOT NULL CHECK(json_valid(data_json)),
      migrated_at INTEGER NOT NULL,
      PRIMARY KEY(collection_name, document_id)
    ) STRICT`
  }]);
}

async function countTarget(env) {
  const result = await tursoExecute(env, [{
    sql: "SELECT collection_name, COUNT(*) AS total FROM catalog_source_documents GROUP BY collection_name"
  }]);
  const rows = result[0]?.response?.result?.rows || [];
  const cols = result[0]?.response?.result?.cols || [];
  const names = cols.map(column => column.name);
  return Object.fromEntries(rows.map(row => {
    const item = Object.fromEntries(row.map((cell, index) => [names[index], cell?.value ?? null]));
    return [String(item.collection_name), Number(item.total || 0)];
  }));
}

export async function onRequest({ request, env }) {
  const reply = (body, status = 200) => Response.json(body, { status, headers: noStore });
  if (request.method !== "POST") return reply({ error: "Method not allowed" }, 405);
  if (!await readAdminToken(request, env)) return reply({ error: "Admin login required" }, 401);

  try {
    const raw = await request.text();
    if (raw.length > 2000) return reply({ error: "Payload too large" }, 413);
    const body = raw ? JSON.parse(raw) : {};
    const action = String(body.action || "preview");
    if (!["preview", "migrate"].includes(action)) return reply({ error: "Action tidak diizinkan." }, 400);

    const account = parseAccount(env);
    const token = await googleToken(account);
    const source = {};
    for (const collection of COLLECTIONS) {
      source[collection] = await readCollection(account.projectId, collection, token);
    }

    await ensureTargetTable(env);
    const before = await countTarget(env);
    const sourceCounts = Object.fromEntries(COLLECTIONS.map(name => [name, source[name].length]));
    if (action === "preview") {
      return reply({
        ok: true,
        action: "preview",
        sourceProject: account.projectId,
        sourceCounts,
        targetCounts: before,
        sourceTotal: Object.values(sourceCounts).reduce((sum, count) => sum + count, 0),
        targetTotal: Object.values(before).reduce((sum, count) => sum + count, 0),
        writePerformed: false,
        note: "Preview hanya membaca Firebase dan menghitung data Turso. Tidak ada dokumen sumber yang diubah."
      });
    }

    const now = Math.floor(Date.now() / 1000);
    let migrated = 0;
    for (const collection of COLLECTIONS) {
      const docs = source[collection];
      for (let start = 0; start < docs.length; start += 80) {
        const chunk = docs.slice(start, start + 80);
        const statements = chunk.map(document => ({
          sql: `INSERT INTO catalog_source_documents
            (collection_name, document_id, data_json, migrated_at)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(collection_name, document_id) DO UPDATE SET
              data_json = excluded.data_json,
              migrated_at = excluded.migrated_at`,
          args: [collection, document.id, JSON.stringify(document.data), now]
        }));
        if (statements.length) {
          await tursoExecute(env, statements);
          migrated += statements.length;
        }
      }
    }

    const after = await countTarget(env);
    const mismatches = COLLECTIONS
      .filter(name => Number(after[name] || 0) !== sourceCounts[name])
      .map(name => ({ collection: name, source: sourceCounts[name], target: Number(after[name] || 0) }));

    return reply({
      ok: mismatches.length === 0,
      action: "migrate",
      sourceProject: account.projectId,
      sourceCounts,
      targetCounts: after,
      migrated,
      mismatches,
      sourcePreserved: true,
      targetTable: "catalog_source_documents",
      nextAction: mismatches.length
        ? "Jangan alihkan API. Periksa selisih koleksi sebelum melanjutkan."
        : "Data katalog mentah sudah tersalin dan jumlah dokumen cocok. Lanjutkan pemetaan ke tabel katalog aktif sebelum mengalihkan pembacaan toko."
    }, mismatches.length ? 503 : 200);
  } catch (error) {
    return reply({ ok: false, error: String(error?.message || "Migrasi katalog gagal.").slice(0, 240) }, 503);
  }
}
