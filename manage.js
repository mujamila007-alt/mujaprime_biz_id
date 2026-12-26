async function manage(r,db){
 const token=r.headers.get('cookie')?.match(/(?:^|; *)__Host-mpnew=([a-f0-9]{64})(?:;|$)/)?.[1]
 const q=(s,...a)=>db.prepare(s).bind(...a)
 const scope='SELECT 1 FROM sessions s JOIN catalog_admins a ON a.customer_id=s.customer_id WHERE s.digest=? AND s.expires>unixepoch()'
 if(!token)return reply({},403)
 const key=await digest(token)
 if(!await q(scope,key).first())return reply({},403)
 if(r.method==='GET')return reply({products:(await db.prepare('SELECT * FROM products ORDER BY position,id').all()).results})
 if(r.method!=='POST'||r.headers.get('origin')!==new URL(r.url).origin||r.headers.get('content-type')!=='application/json')return reply({},403)
 const fail=()=>reply({error:'Periksa harga, metode, induk, dan tautan HTTPS.'},400)
 const b=await r.json().catch(()=>null)
 if(!b||typeof b.name!=='string'||!b.name.trim()||b.name.length>120)return fail()
 const {id,parent_id,method,price,stock,points,position,active,old_price,guide,demo,image,destination}=b
 if(![id,parent_id].every(x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{0,80}$/.test(x)))return fail()
 if(![price,stock,points,position,old_price].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=999999999)||![0,1].includes(active)||!['direct','list','list2'].includes(method)||(method==='direct'&&!price)||(parent_id&&method!=='direct')||(old_price&&old_price<price))return fail()
 if(!['status-aktif','status-whatsapp','status-whatsapp-admin2'].includes(destination))return fail()
 if(![guide,demo,image].every(x=>typeof x==='string'&&(!x||(/^https:\/\/[^\s]+$/i.test(x)&&x.length<1000&&URL.canParse(x)))))return fail()
 const category=b.category??'';if(typeof category!=='string'||category.length>80)return fail()
 const cols='parent_id,name,method,price,stock,points,position,active,old_price,guide,demo,image,destination,category'
 const vals=[parent_id||null,b.name.trim(),method,price,stock,points,position,active,old_price,guide,demo,image,destination,category.trim()]
 const uid=id||crypto.randomUUID()
 const guard=`EXISTS(${scope}) AND (?='' OR EXISTS(SELECT 1 FROM products p WHERE p.id=? AND p.parent_id IS NULL AND p.method IN ('list','list2') AND p.id<>?)) AND (?='' OR NOT EXISTS(SELECT 1 FROM products child WHERE child.parent_id=?))`
 const args=[key,parent_id,parent_id,uid,parent_id,uid]
 const res=id?await q('UPDATE products SET ('+cols+')=('+vals.map(()=>'?').join(',')+') WHERE id=? AND '+guard,...vals,id,...args).run():await q('INSERT INTO products(id,'+cols+') SELECT ?,'+vals.map(()=>'?').join(',')+' WHERE '+guard,uid,...vals,...args).run()
 return res.meta.changes?reply({id:uid}):reply({error:'Induk atau produk tidak tersedia.'},409)
}
