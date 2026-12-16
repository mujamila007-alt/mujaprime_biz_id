// MUJAPRIME isolated support bridge. Never serves customer details or arbitrary SQL.
const DATASETS = ['member_auth', 'failover_state', 'images'];
function reply(status, body) {
  return new Response(JSON.stringify(body), {status, headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
}
async function equalSecret(left, right) {
  if (!left || !right || left.length > 256 || right.length < 32) return false;
  const enc = new TextEncoder();
  const [a,b] = await Promise.all([crypto.subtle.digest('SHA-256',enc.encode(left)),crypto.subtle.digest('SHA-256',enc.encode(right))]);
  const x=new Uint8Array(a), y=new Uint8Array(b);
  let diff=0; for(let i=0;i<x.length;i++) diff |= x[i]^y[i];
  return diff===0;
}
export default {
  async fetch(request, env) {
    const path=new URL(request.url).pathname;
    if (request.method!=='GET' || path!=='/v1/status') return reply(404,{error:'not_found'});
    const token=(request.headers.get('authorization')||'').replace(/^Bearer /,'');
    if (!await equalSecret(token,env.SUPPORT_TOKEN)) return reply(401,{error:'unauthorized'});
    try {
      const {results}=await env.SUPPORT_DB.prepare('SELECT dataset,status,source_count,target_count FROM muja_migration_status').all();
      const state=Object.fromEntries(DATASETS.map(name=>{
        const r=results.find(x=>x.dataset===name);
        const verified=r?.status==='verified'&&Number.isInteger(r.source_count)&&r.source_count>=0&&r.source_count===r.target_count;
        return [name,verified?'verified':'pending'];
      }));
      // A successful KV read proves the binding is functional even if it is empty.
      await env.MEDIA_STAGING.get('__muja_support_probe_v1');
      return reply(200,{ok:true,d1:true,kv:true,datasets:state,productionEnabled:false});
    } catch (_) {
      return reply(503,{ok:false,error:'support_unavailable'});
    }
  }
};
