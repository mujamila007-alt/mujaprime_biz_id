import { readAdminToken } from "../../_admin-auth.js";
const json = (body, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "no-store, max-age=0" } });
export async function onRequest({ request, env }) {
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const session = await readAdminToken(request, env);
  return json(session ? { authenticated: true, email: session.email } : { authenticated: false });
}
