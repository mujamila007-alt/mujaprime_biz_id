const app=document.querySelector('#app'),url=new URL(location.href)
const money=n=>'Rp'+n.toLocaleString('id-ID')
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
async function api(path,data){
 const r=await fetch('/api/'+path,data?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data)}:{cache:'no-store'})
 if(r.status===401)return null
 const j=await r.json()
 if(!r.ok)throw Error(j.error||'Layanan belum tersedia.')
 return j
}
function auth(reg){
 document.title=reg?'Daftar | MUJAPRIME':'Masuk | MUJAPRIME'
 app.innerHTML=`<section class="auth"><h1>${reg?'Buat akun':'Masuk'}</h1><form>${reg?'<label>Nama lengkap<input name="name" maxlength="80" autocomplete="name" required></label><label>WhatsApp<input type="tel" autocomplete="tel" name="wa" required></label>':''}<label>Email<input type="email" name="email" autocomplete="email" required></label><label>Kata sandi<input type="password" name="password" autocomplete="${reg?'new':'current'}-password" minlength="12" maxlength="128" required><small>Minimal 12 karakter</small></label><button>${reg?'Daftar':'Masuk'}</button></form><p id="error" role="alert"></p>${reg?'<a href="/akun-saya/">Sudah punya akun? Masuk</a>':'<a href="/daftar/">Belum punya akun? Daftar</a>'}</section>`
 app.querySelector('form').onsubmit=async e=>{
  e.preventDefault()
  const f=e.target;f.querySelector('button').disabled=true
  try{await api(reg?'register':'login',Object.fromEntries(new FormData(f)));location.replace('/akun-saya/')}
  catch(err){document.querySelector('#error').textContent=err.message;f.querySelector('button').disabled=false}
 }
}
async function show(){
 if(url.pathname==='/admin/')return dashboard()
 if(url.pathname==='/daftar/')return auth(true)
 if(url.pathname==='/akun-saya/'){
  const u=await api('account')
  if(!u)return auth(false)
  document.title='Akun saya | MUJAPRIME'
  app.innerHTML=`<div class="row"><h1>${esc(u.name)}</h1><button>Keluar</button></div><div class="grid"><section>Saldo<h2>${money(u.balance)}</h2></section><section>Poin<h2>${u.points}</h2></section></div><h1>Riwayat pesanan</h1><section>${u.orders.map(o=>'<article>'+esc(o.created_at)+' · '+money(o.total)+' · '+esc(o.status)+'</article>').join('')||'Belum ada pesanan.'}</section>`
  if(u.isAdmin)app.insertAdjacentHTML('afterbegin','<a href="/admin/">Kelola katalog</a>')
  app.querySelector('button').onclick=async()=>{try{await api('logout',{});location.replace('/')}catch{app.querySelector('button').textContent='Coba keluar lagi'}}
  return
 }
 const id=url.searchParams.get('parent'),item=url.searchParams.get('item')
 const {products}=await api('catalog'+(id?'?parent='+encodeURIComponent(id):''))
 if(!id&&!item)return storefront(products)
 const parent=id?(await api('catalog')).products.find(x=>x.id===id):null;const selected=products.find(p=>p.id===item)
 if(selected){app.innerHTML=`<a href="${id?'/?parent='+encodeURIComponent(id):'/'}">← Kembali</a><h1>${esc(selected.name)}</h1><section>${picture(selected)}${links(selected)}${selected.old_price?'<s>'+money(selected.old_price)+'</s>':''}<h2>${money(selected.price)}</h2><p style="white-space:pre-wrap">${esc(selected.description)}</p><p>${selected.rating?"★ "+selected.rating+" · ":""}${selected.discount?"Diskon "+selected.discount+"% · ":""}Terjual ${selected.sold}</p><p>Stok ${selected.stock} · ${selected.points} poin</p>Pemesanan belum dibuka.</section>`;return}
 app.innerHTML=`<h1>${id?esc(parent?.name||'Pilih paket'):'Katalog produk'}</h1>${id?'<p><a href="/">← Semua produk</a></p>':''}${parent?links(parent):''}<div class="grid ${parent?.method==='list2'?'lines':''}">${products.map(p=>'<a class="card" href="/?'+(p.method==='direct'?(id?'parent='+encodeURIComponent(id)+'&':'')+'item=':'parent=')+encodeURIComponent(p.id)+'">'+picture(p)+'<h2>'+esc(p.name)+'</h2><p>'+(p.method==='direct'?money(p.price):'Lihat paket →')+'</p></a>').join('')||'<section class="empty"><b>◇</b><h2>Belum ada '+(id?'paket':'produk')+'</h2><p>'+(id?'Paket akan muncul di sini setelah tersedia.':'Produk akan muncul di sini setelah diterbitkan.')+'</p></section>'}</div>`
}
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()})
show().catch(()=>app.textContent='Layanan belum tersedia. Silakan muat ulang.')
