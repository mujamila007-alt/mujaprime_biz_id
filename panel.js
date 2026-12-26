
async function media(r,db,id){
 if(r.method!=='GET'||!/^[a-f0-9-]{36}$/.test(id))return reply({},404)
 const row=await db.prepare(`SELECT m.data FROM catalog_media m JOIN products p ON p.image='/media/'||m.id WHERE m.id=? AND ((p.active=1 AND (p.parent_id IS NULL OR EXISTS(SELECT 1 FROM products a WHERE a.id=p.parent_id AND a.active=1 AND a.method!='direct'))) OR EXISTS(SELECT 1 FROM sessions s JOIN catalog_admins c ON c.customer_id=s.customer_id WHERE s.digest=? AND s.expires>unixepoch())) LIMIT 1`).bind(id,await digest((r.headers.get('cookie')||'').match(/(?:^|; *)__Host-mpnew=([a-f0-9]{64})(?:;|$)/)?.[1]||'')).first()
 if(!row)return reply({},404)
 return new Response(Uint8Array.from(atob(row.data),x=>x.charCodeAt(0)),{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}})
}
async function banners(db){
 const rows=await db.prepare("SELECT payload FROM admin_records WHERE area='sections' ORDER BY created_at,id").all()
 return reply({slides:rows.results.map(x=>JSON.parse(x.payload)).filter(x=>x.status==='Aktif').sort((a,b)=>a.position-b.position).map(x=>[x.tag,x.name,x.note])})
}
async function panelData(r,db,q,scope,key){
 const area=new URL(r.url).searchParams.get('area')
 const reports={
 overview:`SELECT (SELECT count(*) FROM products WHERE parent_id IS NULL) Produk,(SELECT count(*) FROM products WHERE parent_id IS NOT NULL) Item,(SELECT count(*) FROM customers) Pendaftar,(SELECT count(*) FROM orders) Pesanan,(SELECT coalesce(sum(total),0) FROM orders WHERE status='paid') Pendapatan,(SELECT count(*) FROM products WHERE stock=0 AND active=1) Habis,(SELECT coalesce(sum(amount),0) FROM ledger WHERE unit='points') Poin,(SELECT count(*) FROM admin_records WHERE area='redeems') Penukaran`,
 people:`SELECT c.created_at Tanggal,p.name Nama,p.wa WhatsApp,c.email Email,coalesce((SELECT sum(amount) FROM ledger l WHERE l.customer_id=c.id AND unit='points'),0) Poin FROM customers c JOIN profiles p ON c.id=p.customer_id ORDER BY c.created_at DESC`,
 orders:`SELECT o.id ID,o.created_at Tanggal,p.name Nama,p.wa WhatsApp,(SELECT group_concat(name) FROM order_items WHERE order_id=o.id) Produk,o.total Total,o.status Status FROM orders o JOIN profiles p ON p.customer_id=o.customer_id ORDER BY o.created_at DESC`,
 logs:`SELECT l.created_at Tanggal,p.name Nama,c.email Email,p.wa WhatsApp,l.amount Poin,l.reference Referensi FROM ledger l JOIN customers c ON l.customer_id=c.id JOIN profiles p ON c.id=p.customer_id WHERE unit='points' ORDER BY l.created_at DESC`,
 ranking:`SELECT p.name Nama,p.wa WhatsApp,count(*) Pembelian,sum(o.total) Total FROM orders o JOIN profiles p ON p.customer_id=o.customer_id WHERE o.status='paid' GROUP BY o.customer_id ORDER BY Total DESC`
 }
 const fields={sections:['tag','name','note','position','status'],canva:['name','wa','email','plan','start','end','note'],capcut:['name','wa','email','plan','start','end','note'],vip:['name','wa','count','vip'],rewards:['name','points','stock','image','note','status'],redeems:['name','wa','reward','points','status'],installs:['first','last','version','opens','brand','model'],chat:['time','visitor','page','message','answer']}
 if(r.method==='GET'){
  if(Object.hasOwn(reports,area))return reply({rows:(await db.prepare(reports[area]).all()).results})
  if(!Object.hasOwn(fields,area))return reply({},404)
  return reply({rows:(await q('SELECT id,payload FROM admin_records WHERE area=? ORDER BY created_at DESC',area).all()).results.map(x=>({...JSON.parse(x.payload),id:x.id}))})
 }
 const b=await r.json().catch(()=>null)
 if(!b||!['sections','canva','capcut','vip','rewards'].includes(area))return reply({},403)
 const values={}
 for(const k of fields[area]){
  const v=b[k]
  if(typeof v!=='string'||v.length>1500||(['points','stock','count','position'].includes(k)&&!/^\d{1,9}$/.test(v)))return reply({error:'Periksa formulir.'},400)
  values[k]=v.trim()
 }
 if(!values.name||values.image&&!/^https:\/\/\S+$/.test(values.image)||values.end&&values.start>values.end)return reply({error:'Periksa nama, tanggal, dan URL.'},400)
 const id=b.id||crypto.randomUUID()
 const res=b.remove?await q(`DELETE FROM admin_records WHERE id=? AND area=? AND EXISTS(${scope})`,id,area,key).run():b.id?await q(`UPDATE admin_records SET payload=? WHERE id=? AND area=? AND EXISTS(${scope})`,JSON.stringify(values),id,area,key).run():await q(`INSERT INTO admin_records(id,area,payload) SELECT ?,?,? WHERE EXISTS(${scope})`,id,area,JSON.stringify(values),key).run()
 return res.meta.changes?reply({id}):reply({error:'Data sudah berubah.'},409)
}
