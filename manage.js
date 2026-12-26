async function manage(r,db){
 const token=r.headers.get('cookie')?.match(/(?:^|; *)__Host-mpnew=([a-f0-9]{64})(?:;|$)/)?.[1]
 const q=(s,...a)=>db.prepare(s).bind(...a)
 const scope='SELECT 1 FROM sessions s JOIN catalog_admins a ON a.customer_id=s.customer_id WHERE s.digest=? AND s.expires>unixepoch()'
 if(!token)return reply({},403)
 const key=await digest(token)
 if(!await q(scope,key).first())return reply({},403)
 if(r.method!=='GET'&&(r.method!=='POST'||r.headers.get('origin')!==new URL(r.url).origin||r.headers.get('content-type')!=='application/json'))return reply({},403)
 if(new URL(r.url).pathname==='/api/admin-panel')return panelData(r,db,q,scope,key)
 if(r.method==='GET')return reply({products:(await db.prepare('SELECT * FROM products ORDER BY position,id').all()).results})
 if(r.method!=='POST'||r.headers.get('origin')!==new URL(r.url).origin||r.headers.get('content-type')!=='application/json')return reply({},403)
 const fail=()=>reply({error:'Periksa harga, metode, induk, dan tautan HTTPS.'},400)
 const b=await r.json().catch(()=>null)
 if(b?.remove&&typeof b.id==='string'){
  const result=await q(`DELETE FROM products WHERE id=? AND revision=? AND NOT EXISTS(SELECT 1 FROM products WHERE parent_id=?) AND NOT EXISTS(SELECT 1 FROM order_items WHERE product_id=?) AND EXISTS(${scope})`,b.id,b.revision??0,b.id,b.id,key).run()
  return result.meta.changes?reply({ok:true}):reply({error:'Produk berubah, memiliki item atau sudah dipesan. Nonaktifkan bila diperlukan.'},409)
 }
 if(!b||typeof b.name!=='string'||!b.name.trim()||b.name.length>120)return fail()
 const {id,parent_id,method,price,stock,points,position,active,old_price,guide,demo,destination,description="",kind="Produk",sold=0,rating=0,discount=0}=b
 let image=b.image
 if(![id,parent_id].every(x=>typeof x==='string'&&/^[a-zA-Z0-9_-]{0,80}$/.test(x)))return fail()
 if(![price,stock,points,position,old_price].every(x=>Number.isSafeInteger(x)&&x>=0&&x<=999999999)||![0,1].includes(active)||!['direct','list','list2'].includes(method)||(method==='direct'&&!price)||(parent_id&&method!=='direct')||(old_price&&old_price<price))return fail()
 if(!['status-aktif','status-whatsapp','status-whatsapp-admin2'].includes(destination))return fail()
 if(typeof description!=='string'||description.length>8000||typeof kind!=='string'||kind.length>80||!Number.isFinite(rating)||rating<0||rating>5||!Number.isInteger(sold)||sold<0||sold>999999999||!Number.isInteger(discount)||discount<0||discount>100)return fail()
 if(typeof image!=='string')return fail()
 const upload=image.startsWith('data:image/webp;base64,')?image.slice(23):null
 if(upload!==null&&(!/^UklGR[A-Za-z0-9+/]+=*$/.test(upload)||upload.length>710000||upload.length%4||atob(upload.slice(0,16)).slice(8)!=='WEBP'))return fail()
 if(![guide,demo].every(x=>typeof x==='string'&&(!x||/^\/[a-zA-Z0-9_/-]+$/.test(x)&&!x.startsWith('//')||/^https:\/\/[^\s]+$/i.test(x)&&x.length<1000&&URL.canParse(x))))return fail()
 if(!upload&&!/^\/media\/[a-f0-9-]{36}$/.test(image)&&![image].every(x=>typeof x==='string'&&(!x||(/^https:\/\/[^\s]+$/i.test(x)&&x.length<1000&&URL.canParse(x)))))return fail()
 const category=b.category??'';if(typeof category!=='string'||category.length>80)return fail()
 const cols='parent_id,name,method,price,stock,points,position,active,old_price,guide,demo,image,destination,category,description,kind,rating,discount,sold'
 const mediaId=crypto.randomUUID()
 if(upload)image='/media/'+mediaId
 const vals=[parent_id||null,b.name.trim(),method,price,stock,points,position,active,old_price,guide,demo,image,destination,category.trim(),description,kind,rating,discount,sold]
 const uid=id||crypto.randomUUID()
 const guard=`EXISTS(${scope}) AND (?='' OR EXISTS(SELECT 1 FROM products p WHERE p.id=? AND p.parent_id IS NULL AND p.method IN ('list','list2') AND p.id<>?)) AND (?='' OR NOT EXISTS(SELECT 1 FROM products child WHERE child.parent_id=?))`
 const args=[key,parent_id,parent_id,uid,parent_id,uid]
 const op=id?q('UPDATE products SET ('+cols+')=('+vals.map(()=>'?').join(',')+'), revision=revision+1 WHERE id=? AND (? IS NULL OR revision=?) AND '+guard,...vals,id,b.revision??null,b.revision??null,...args):q('INSERT INTO products(id,'+cols+') SELECT ?,'+vals.map(()=>'?').join(',')+' WHERE '+guard,uid,...vals,...args)
 const ops=[op]
 if(upload)ops.push(q('INSERT INTO catalog_media(id,data) SELECT ?,? WHERE EXISTS(SELECT 1 FROM products WHERE id=? AND image=?)',mediaId,upload,uid,image))
 const [res]=await db.batch(ops)
 return res.meta.changes?reply({id:uid}):reply({error:'Induk atau produk tidak tersedia.'},409)
}
