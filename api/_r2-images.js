const CATALOG_IMAGE_COLLECTIONS=new Set(['products','collection_items','poin_products']);
const R2_IMAGE_COLLECTIONS=new Set([...CATALOG_IMAGE_COLLECTIONS,'orders']);
export function r2Configured(){return Boolean(process.env.R2_IMAGE_STORE_URL&&process.env.R2_IMAGE_STORE_TOKEN);}
export function useR2Images(collection){return R2_IMAGE_COLLECTIONS.has(collection)&&r2Configured();}
export async function r2Request(payload){
  try{
    const response=await fetch(process.env.R2_IMAGE_STORE_URL,{method:'POST',headers:{'Content-Type':'application/json','Authorization':'Bearer '+process.env.R2_IMAGE_STORE_TOKEN},body:JSON.stringify(payload),signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw new Error('R2 returned '+response.status);
    return await response.json();
  }catch(error){
    console.error('[r2-images] request failed',{action:payload.action,collection:payload.collection,code:error?.name});
    throw Object.assign(new Error('Penyimpanan gambar Cloudflare R2 belum dapat diproses. Coba kembali.'),{status:503,code:'R2_UNAVAILABLE'});
  }
}
export async function readR2Images(collection,ids,excluded=[]){
  const map=new Map();
  for(let start=0;start<ids.length;start+=8){
    const result=await r2Request({action:'read',collection,ids:ids.slice(start,start+8)});
    for(const [id,images] of result.entries||[])map.set(id,Object.fromEntries(Object.entries(images).filter(([field])=>!excluded.includes(field))));
  }
  return map;
}
export async function writeR2Images(collection,id,images){await r2Request({action:'write',collection,id,images});}
export async function deleteR2Images(collection,id){await r2Request({action:'delete',collection,id});}
