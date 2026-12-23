const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function json(body, status, method = "GET") {
  return new Response(method === "HEAD" ? null : JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...NO_STORE }
  });
}

export async function onRequest({ request }) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return json({ error: "Method not allowed" }, 405, request.method);
  }

  // Production deployment marker: this catch-all deliberately never proxies requests to Vercel.
  // A Pages Function with a more specific route (for example /api/health
  // or /api/db-audit) handles migrated endpoints before this fallback.
  const pathname = new URL(request.url).pathname;
  return json({
    ok: false,
    code: "CLOUDFLARE_API_NOT_MIGRATED",
    error: "Endpoint API ini belum dipindahkan sepenuhnya ke Cloudflare Workers/Pages Functions.",
    endpoint: pathname,
    platform: "cloudflare",
    vercelProxy: false,
    nextAction: "Migrasikan endpoint ini ke functions/api terlebih dahulu. Tidak ada fallback atau penerusan ke Vercel."
  }, 501, request.method);
}
