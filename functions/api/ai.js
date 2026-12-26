import { throttle } from "../_throttle.js";
const noStore = { "Cache-Control": "no-store, max-age=0" };
const json = (body, status = 200) => Response.json(body, { status, headers: noStore });

export async function onRequest({ request, env }) {
  if (request.method !== "POST") return json({ error: "Method not allowed" }, 405);

  if (request.headers.get("Origin") !== new URL(request.url).origin) return json({ error: "ORIGIN_DENIED" }, 403);
  if (!await throttle(env, request, "ai")) return json({ error: "RATE_LIMIT", message: "Terlalu banyak permintaan. Coba lagi sebentar.", retryAfter: 60 }, 429);

  if(env.MP_V3==='true'&&(env.MP_V3_AI!=='true'||new URL(request.url).origin!=='https://www.mujaprime.biz.id'))
    return json({error:'AI_NOT_CONFIGURED'},503);
  const key = env.GROQ_API_KEY;
  if (typeof key !== "string" || !key.trim()) {
    return json({
      error: "AI_NOT_CONFIGURED",
      message: "GROQ_API_KEY belum dikonfigurasi pada Cloudflare."
    }, 503);
  }

  try {
    const raw = await request.text();
    if (raw.length > 40000) return json({ error: "PAYLOAD_TOO_LARGE" }, 413);
    const body = raw ? JSON.parse(raw) : {};
    const history = (Array.isArray(body.messages) ? body.messages : [])
      .filter(message => message && ["user", "assistant"].includes(message.role))
      .slice(-4)
      .map(message => ({
        role: message.role,
        content: String(message.content || "").slice(0, 1800)
      }));
    const system = env.MP_V3==='true' ? 'Kamu asisten MUJAPRIME. Bantu pelanggan memilih produk, mendaftar dan membayar. Selalu arahkan ke total serta tujuan pada halaman pembayaran. Bukti diperiksa admin. Jangan berikan nomor tujuan, tautan, kode, atau menjanjikan status transaksi. Jangan minta data rahasia.' : String(
      body.system || "Kamu AI MujaPrime. Jawab singkat, jelas, ramah, dan membantu pelanggan."
    ).slice(0, 8000);
    const model = env.GROQ_MODEL || "openai/gpt-oss-20b";

    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${key}`
      },
      body: JSON.stringify({
        model,
        messages: [{ role: "system", content: system }, ...history],
        temperature: 0.55,
        max_completion_tokens: 350
      }),
      signal: AbortSignal.timeout(25000)
    });
    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
      if (response.status === 429) {
        return json({
          error: "RATE_LIMIT",
          message: "AI sedang sibuk karena batas penggunaan sementara.",
          retryAfter: Number(response.headers.get("retry-after")) || 15
        }, 429);
      }
      if ([401, 403].includes(response.status)) {
        return json({
          error: "AI_AUTH_ERROR",
          message: "Akses layanan AI perlu diperiksa admin."
        }, response.status);
      }
      return json({
        error: "AI_UPSTREAM_ERROR",
        message: "Layanan AI belum dapat memproses permintaan."
      }, response.status >= 500 ? 502 : response.status);
    }

    const reply = data?.choices?.[0]?.message?.content?.trim() ||
      "Maaf kak, saya belum bisa menjawab pertanyaan itu.";
    return json({ reply, model });
  } catch (error) {
    if (error?.name === "TimeoutError" || error?.name === "AbortError") {
      return json({ error: "AI_TIMEOUT", message: "Respons AI terlalu lama. Silakan coba lagi." }, 504);
    }
    return json({ error: "AI_ERROR", message: "Terjadi kesalahan pada layanan AI." }, 400);
  }
}
