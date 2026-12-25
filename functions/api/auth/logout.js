import { clearAdminCookie } from "../../_admin-auth.js";
export async function onRequest({ request }) {
  if (request.method !== "POST") {
    return Response.json({ error: "Method not allowed" }, { status: 405, headers: { Allow: "POST", "Cache-Control": "no-store" } });
  }
  if (request.headers.get("Origin") !== new URL(request.url).origin) {
    return Response.json({error:"ORIGIN_DENIED"}, {status:403,headers:{"Cache-Control":"no-store"}});
  }
  return Response.json({ ok: true }, {
    headers: { "Cache-Control": "no-store, max-age=0", "Set-Cookie": clearAdminCookie() }
  });
}
