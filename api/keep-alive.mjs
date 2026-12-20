// Segundo canal do keep-alive do Supabase (crons em vercel.json).
// A chave é a publicável, a mesma que já vai no JS público do app.
const URL_SB = "https://qdxzzptsfoszgnahxjpq.supabase.co";
const KEY = "sb_publishable_YMS9fIIUeRvpYtRKAgUk2Q_1HdP5l2l";

async function ping() {
  let status = 0;
  for (let i = 0; i < 3 && status !== 200; i++) {
    if (i) await new Promise((ok) => setTimeout(ok, 2000));
    try {
      const r = await fetch(URL_SB + "/rest/v1/rpc/keep_alive", {
        method: "POST",
        headers: { apikey: KEY, "Content-Type": "application/json" },
        body: JSON.stringify({ origem: "vercel" }),
        signal: AbortSignal.timeout(8000),
      });
      status = r.status;
    } catch {
      status = 0;
    }
  }
  return status;
}

export default async function handler(req, res) {
  const status = await ping();
  if (status !== 200) console.error("Keep-alive do Supabase falhou", status);
  res.setHeader("Cache-Control", "no-store");
  res.status(status === 200 ? 200 : 502).json({ ok: status === 200, status });
}
