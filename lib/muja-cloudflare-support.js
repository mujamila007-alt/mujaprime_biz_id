// Cloudflare is deliberately diagnostic-only until the source is migrated and verified.
const DATASETS=['member_auth','failover_state','images'];
export function isCloudflarePreviewEnabled(env=process.env) {
  return env.VERCEL_ENV==='preview' && env.MUJA_CLOUDFLARE_PREVIEW==='1';
}
export async function getCloudflareSupportStatus(env=process.env, fetcher=fetch) {
  if (!isCloudflarePreviewEnabled(env)) return {status:404,body:{error:'Not found'}};
  const url=env.MUJA_CLOUDFLARE_SUPPORT_URL;
  const token=env.MUJA_CLOUDFLARE_SUPPORT_TOKEN;
  if (!url || !token || token.length<32) return {status:503,body:{ok:false,error:'Cloudflare support not configured'}};
  try {
    const endpoint=new URL(url);
    if (endpoint.protocol!=='https:' || endpoint.username || endpoint.password || endpoint.pathname!=='/v1/status' || endpoint.search || endpoint.hash) throw new Error('invalid URL');
    const response=await fetcher(endpoint.href,{method:'GET',headers:{authorization:'Bearer '+token},cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000)});
    if (!response.ok) throw new Error('worker unavailable');
    const data=await response.json();
    if (data.ok!==true || data.d1!==true || data.kv!==true || data.productionEnabled!==false) throw new Error('unexpected status');
    const datasets=Object.fromEntries(DATASETS.map(key=>[key,data.datasets?.[key]==='verified'?'verified':'pending']));
    return {status:200,body:{ok:true,d1:true,kv:true,datasets,productionEnabled:false}};
  } catch (_) {
    return {status:503,body:{ok:false,error:'Cloudflare support unavailable'}};
  }
}
