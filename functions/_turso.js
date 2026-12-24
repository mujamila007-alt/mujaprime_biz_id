const COLLECTIONS = new Set(["access_tokens","ai_chat_logs","app_installs","app_stats","collection_items","deleted_accounts","email_logs","leaderboard","manual_members","capcut_members","orders","poin_products","poin_redeems","products","registered_emails","registrations","sections","settings","user_poins"]);
function tursoUrl(value) {
  const raw=String(value||"").trim();
  if(!/^libsql:\/\//i.test(raw))throw new Error("TURSO_DATABASE_URL harus menggunakan libsql://.");
  const url=new URL(raw.replace(/^libsql:/i,"https:"));
  if(url.protocol!=="https:"||url.username||url.password)throw new Error("TURSO_DATABASE_URL tidak valid.");
  url.pathname="/v2/pipeline";url.search="";url.hash="";
  return url.toString();
}
export async function tursoExecute(env, statements) {
  if(!env.TURSO_AUTH_TOKEN)throw new Error("TURSO_AUTH_TOKEN belum dikonfigurasi.");
  if(!Array.isArray(statements)||!statements.length||statements.length>100)throw new Error("Jumlah statement tidak valid.");
  const requests=statements.map(item=>({
    type:"execute",
    stmt:{sql:String(item.sql),args:(item.args||[]).map(value=>value===null?{type:"null"}:typeof value==="number"?{type:Number.isInteger(value)?"integer":"float",value:Number.isInteger(value)?String(value):value}:typeof value==="boolean"?{type:"integer",value:value?"1":"0"}:{type:"text",value:String(value)})}
  }));
  requests.push({type:"close"});
  const response=await fetch(tursoUrl(env.TURSO_DATABASE_URL),{
    method:"POST",
    headers:{Authorization:"Bearer "+env.TURSO_AUTH_TOKEN,"Content-Type":"application/json"},
    body:JSON.stringify({requests}),
    signal:AbortSignal.timeout(15000)
  });
  if(!response.ok)throw new Error("Turso HTTP "+response.status);
  const payload=await response.json();
  const errors=(payload.results||[]).filter(x=>x.type==="error");
  if(errors.length)throw new Error("Turso SQL gagal: "+String(errors[0].error?.message||"unknown").slice(0,180));
  return payload.results||[];
}
export function validateMujaCollection(name) {
  if(!COLLECTIONS.has(String(name)))throw new Error("Koleksi tidak diizinkan.");
  return String(name);
}
