const fields=new Set(['image','imageUrl','imageURL','photo','photoUrl','photoURL','avatar','avatarUrl','banner','bannerUrl','logo','logoUrl','paymentProof','proofImage','thumbnail','thumbnailUrl']);
const collections=new Set(['products','collection_items','poin_products']);
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9_.:@+-]{1,220}$/.test(id);
const key=(c,id)=>'catalog/'+c+'/'+encodeURIComponent(id)+'.json';
const json=(body,status=200)=>Response.json(body,{status,headers:{'Cache-Control':'no-store'}});
export default {async fetch(req,env){
  const token=req.headers.get('Authorization')||'';
  const expected='Bearer '+env.IMAGE_TOKEN;
  const enc=new TextEncoder();
  if(!env.IMAGE_TOKEN||token.length!==expected.length||!crypto.subtle.timingSafeEqual(enc.encode(token),enc.encode(expected)))return json({error:'Unauthorized'},401);
  if(req.method!=='POST')return json({error:'Method not allowed'},405);
  if(Number(req.headers.get('Content-Length')||0)>4000000)return json({error:'Payload too large'},413);
  try {
    const raw=await req.text();if(raw.length>4000000)return json({error:'Payload too large'},413);
    const b=JSON.parse(raw), c=b.collection;
    if(b.action==='health'){await env.IMAGES.head('health-check');return json({ok:true});}
    if(!collections.has(c))return json({error:'Invalid collection'},400);
    if(b.action==='read'){
      if(!Array.isArray(b.ids)||b.ids.length>20||!b.ids.every(validId))return json({error:'Invalid IDs'},400);
      const entries=await Promise.all(b.ids.map(async id=>{const o=await env.IMAGES.get(key(c,id));return [id,o?await o.json():null];}));
      return json({entries:entries.filter(([,v])=>v!==null)});
    }
    if(!validId(b.id))return json({error:'Invalid ID'},400);
    const k=key(c,b.id);
    if(b.action==='delete'){
      await env.IMAGES.put(k,JSON.stringify(Object.fromEntries([...fields].map(f=>[f,'']))));return json({ok:true});
    }
    if(b.action==='write'){
      if(!b.images||typeof b.images!=='object'||Array.isArray(b.images))return json({error:'Invalid images'},400);
      const entries=Object.entries(b.images);
      if(!entries.length||entries.some(([f,v])=>!fields.has(f)||typeof v!=='string'||v.length>3000000))return json({error:'Invalid image field'},400);
      for(let i=0;i<4;i++){
        const old=await env.IMAGES.get(k),previous=old?await old.json():{};
        const updated=JSON.stringify({...previous,...Object.fromEntries(entries)});
        if(updated.length>12000000)return json({error:'Image document too large'},413);
        const put=await env.IMAGES.put(k,updated,{onlyIf:old?{etagMatches:old.etag}:{etagDoesNotMatch:'*'}});
        if(put)return json({ok:true});
      }
      return json({error:'Concurrent update'},409);
    }
    return json({error:'Unknown action'},400);
  }catch(e){console.error('R2 operation failed',e?.name);return json({error:'Image storage unavailable'},503);}
}};