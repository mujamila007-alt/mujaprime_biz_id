(()=>{
 const first=document.querySelector('[data-tab="dashboard"]')
 if(!first)return
 const b=document.createElement('button')
 b.className='tab';b.textContent='SYSTEM & DATABASE MONITOR'
 first.after(b)
 const dialog=document.createElement('dialog')
 dialog.style.cssText='border:1px solid #9996;border-radius:24px;padding:24px;width:min(90vw,610px);background:var(--bg-card,#20202bea);color:var(--text-1,#fff);backdrop-filter:blur(25px);line-height:1.7'
 const close=document.createElement('button');close.textContent='Tutup';close.onclick=()=>dialog.close()
 const body=document.createElement('div')
 dialog.append(close,body);document.body.append(dialog)
 b.onclick=async()=>{
 dialog.showModal();body.textContent='Memeriksa layanan…'
 try{
 const r=await fetch('/api/db',{method:'POST',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify({action:'system:monitor'}),signal:AbortSignal.timeout(5000)})
 if(!r.ok)throw Error()
 const m=await r.json()
 body.replaceChildren()
 for(const [name,labels] of Object.entries({Turso:['Storage','Rows read','Rows written','Sisa kuota','Persentase'],Cloudflare:['R2 storage','Operasi R2','D1','Workers','Cache hit','Backup','Koneksi'],Firebase:['Auth','Akun','Google','Firestore','Notifikasi'],Website:['Utama','Cadangan','Backup terakhir','Sinkronisasi','Error','API','Gangguan']})){
 const title=document.createElement('h3');title.textContent=name;body.append(title)
 if(name==='Turso')body.append(m.status,m.latency==null?'':' · '+m.latency+' ms',document.createElement('br'))
 body.append(labels.join(', ')+' — Data belum tersedia')
 }
 body.append(document.createElement('hr'),'Pembaruan '+new Date(m.time).toLocaleString('id-ID'))
 }catch{body.textContent='Monitor tidak tersedia. Periksa sesi admin dan konfigurasi pengujian.'}
 }
})()
