const NO_STORE = { "Cache-Control": "no-store, max-age=0" };
const ALLOWED_METHODS = new Set(["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"]);

function json(body, status) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", ...NO_STORE }
  });
}

export async function onRequest({ request, env }) {
  if (!ALLOWED_METHODS.has(request.method)) {
    return json({ error: "Method not allowed" }, 405);
  }

  let upstream;
  try {
    upstream = new URL(env.VERCEL_ORIGIN || "");
  } catch {
    return json({ error: "Backend belum dikonfigurasi. Atur VERCEL_ORIGIN pada Cloudflare Pages." }, 503);
  }
  if (upstream.protocol !== "https:" || !upstream.hostname || upstream.username || upstream.password) {
    return json({ error: "Konfigurasi backend tidak valid." }, 503);
  }

  const incomingUrl = new URL(request.url);
  const origin = request.headers.get("Origin");
  const isMutation = !["GET", "HEAD", "OPTIONS"].includes(request.method);

  // Reject cross-site browser mutations before translating the Origin header
  // for the legacy Vercel API's same-origin check.
  if (isMutation && origin && origin !== incomingUrl.origin) {
    return json({ error: "Permintaan lintas situs ditolak." }, 403);
  }

  const target = new URL(incomingUrl.pathname + incomingUrl.search, upstream.origin);
  const headers = new Headers(request.headers);
  headers.delete("host");
  headers.set("Origin", upstream.origin);
  headers.set("X-Forwarded-Host", incomingUrl.host);
  headers.set("X-Forwarded-Proto", incomingUrl.protocol.slice(0, -1));
  headers.set("Cache-Control", "no-store");

  let response;
  try {
    response = await fetch(new Request(target, {
      method: request.method,
      headers,
      body: ["GET", "HEAD"].includes(request.method) ? undefined : request.body,
      redirect: "manual"
    }));
  } catch {
    return json({ error: "Backend utama sementara tidak dapat dihubungi." }, 502);
  }

  const responseHeaders = new Headers(response.headers);
  responseHeaders.set("Cache-Control", "no-store, max-age=0");
  const location = responseHeaders.get("Location");
  if (location) {
    try {
      const redirectUrl = new URL(location);
      if (redirectUrl.origin === upstream.origin) {
        responseHeaders.set("Location", incomingUrl.origin + redirectUrl.pathname + redirectUrl.search + redirectUrl.hash);
      }
    } catch {
      // Preserve non-URL Location values unchanged.
    }
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers: responseHeaders
  });
}
