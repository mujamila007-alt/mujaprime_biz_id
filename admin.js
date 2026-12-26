const picture=p=>p.image?'<img alt="" loading="lazy" referrerpolicy="no-referrer" src="'+esc(p.image)+'">':''
const links=p=>['guide','demo'].map(k=>p[k]?'<a rel="noreferrer" target="_blank" href="'+esc(p[k])+'">'+(k==='guide'?'Panduan':'Demo')+'</a> ':'').join('')
const menus={overview:'Dashboard',products:'Produk',sections:'Section Header',people:'Pendaftar',canva:'Member Canva',capcut:'Member CapCut',vip:'Top Pembeli',rewards:'Tukar Poin',redeems:'User Tukar Poin',items:'Item Koleksi',orders:'Pesanan',logs:'Log Poin',installs:'Install APK',chat:'Chat AI'}
Object.assign(icons,{chart:'M3 3v17h18M7 14l4-5 4 3 6-8',file:'M3 5h7l2 3h9v12H3Z',star:'M12 2l3 7h7l-5 5 2 8-7-4-7 4 2-8-5-5h7Z',gift:'M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C2 9 4-2 12 9C20-2 22 9 12 9',edit:'M4 16L17 3l4 4L8 20l-5 1zM14 6l4 4',trash:'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7',chat:'M3 4h18v13H9l-6 4ZM7 9h10M7 13h6',phone:'M6 2h12v20H6ZM10 18h4',drag:'M4 6h16M4 12h16M4 18h16'})
const csv=rows=>{
 const cell=x=>'"'+String(x??'').replace(/^[\s]*[=+@\-\t\r]/,m=>"'"+m).replaceAll('"','""')+'"'
 const blob=new Blob(['\uFEFF'+[Object.keys(rows[0]),...rows.map(r=>Object.values(r))].map(row=>row.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})
 const a=document.createElement('a');a.download='MUJAPRIME.csv';a.href=URL.createObjectURL(blob);a.click();setTimeout(()=>URL.revokeObjectURL(a.href),3000)
}
const metrics=stats=>'<div class="metrics">'+Object.entries(stats).map(([k,v])=>'<div>'+esc(k)+'<strong>'+esc(v)+'</strong></div>').join('')+'</div>'
const editBtns=i=>`<button aria-label="Edit" data-edit="${i}">${icon('edit')}</button><button aria-label="Hapus" data-delete="${i}">${icon('trash')}</button>`
const table=(cols,lines,empty='Belum ada data.')=>`<div class="tablebox"><table><thead><tr>${cols.map(k=>'<th>'+esc(k)+'</th>').join('')}</tr></thead><tbody>${lines.join('')||'<tr><td colspan="'+cols.length+'">'+esc(empty)+'</td></tr>'}</tbody></table></div>`
const searchTools=`<input id="filter" type="search" placeholder="Cari produk..." aria-label="Cari"><button id="find" aria-label="Cari">${icon('search')}</button><button id="clear" aria-label="Bersihkan">×</button>`
const layoutOnly=location.pathname==='/admin/'&&new URLSearchParams(location.search).get('layout')==='1'
async function dashboard(){
 document.body.classList.add('backoffice')
 const tab=url.searchParams.get('tab'),area=Object.hasOwn(menus,tab)?tab:'overview'
 const symbols=['chart','box','grid','user','user','user','star','gift','user','file','cart','star','phone','chat']
 document.title=menus[area]+' · MUJAPRIME Admin'
 const u=layoutOnly?null:await api('account')
 const logo=el('.brand img').src
 app.innerHTML=`<aside class="rail"><div class="rail-logo"><img src="${logo}" alt=""> <strong>MUJAPRIME</strong><button aria-label="Ringkas menu" id="fold">‹</button></div><small>WORKSPACE</small><nav>${Object.entries(menus).map(([k,v],i)=>'<a title="'+v+'" class="'+(area===k?'current':'')+'" href="?tab='+k+(layoutOnly?'&layout=1':'')+'">'+icon(symbols[i])+'<span>'+v+'</span></a>').join('')}</nav><div class="rail-base"><i></i><span>Sistem administrasi MUJAPRIME</span></div></aside><div class="workspace"><div class="mast"><button id="expand" aria-label="Buka menu">${icon('menu')}</button><div>MUJAPRIME<small>CONTROL CENTER</small></div><a href="/">${icon('home')} Beranda</a>${u?'<button id="signout">Logout</button>':''}</div><section id="board"></section></div>`
 el('#fold').onclick=()=>{app.classList.toggle('compact');app.classList.remove('open')}
 el('#expand').onclick=()=>app.classList.toggle('open')
 if(u)el('#signout').onclick=async()=>{await api('logout',{});location.replace('/admin/')}
 const board=el('#board')
 if(layoutOnly){
  board.insertAdjacentHTML('beforebegin','<div class="viewmode">Pratinjau tata letak · Tanpa data dan penyimpanan <a href="/admin/?tab='+area+'">Masuk Admin →</a></div>')
  if(area==='items'||area==='products')return listCatalog(board,area==='items')
  board.innerHTML='<h1>'+menus[area]+'</h1><p>Masuk sebagai admin untuk melihat data.</p>'
  return
 }
 if(!u){
  const reg=url.searchParams.has('register')
  board.innerHTML=`<div class="gate"><img src="${logo}" alt=""><h1>${reg?'Daftar akun':'Masuk Admin'}</h1><p>${esc(menus[area])} · Akses khusus admin</p><form>${reg?'<label>Nama lengkap<input name="name" maxlength="80" required></label><label>WhatsApp<input type="tel" name="wa" required></label>':''}<label>Email<input type="email" name="email" required autocomplete="username"></label><label>Kata sandi<input type="password" name="password" minlength="12" maxlength="128" required autocomplete="${reg?'new':'current'}-password" placeholder="Minimal 12 karakter"></label><button>${reg?'Daftar akun':'Masuk'}</button><div role="alert"></div></form><a href="?tab=${area}${reg?'':'&register=1'}">${reg?'Kembali ke login':'Belum punya akun? Daftar'}</a></div>`
  board.querySelector('form').onsubmit=async e=>{e.preventDefault();const f=e.target;f.querySelector('button').disabled=true
   try{await api(reg?'register':'login',Object.fromEntries(new FormData(f)));location.replace('?tab='+area)}
   catch(err){f.querySelector('[role=alert]').textContent=err.message;f.querySelector('button').disabled=false}}
  return
 }
 if(!u.isAdmin){board.innerHTML='<h1>Akses khusus admin</h1><p>Akun ini belum memiliki hak admin. Gunakan ID akun berikut untuk meminta akses kepada pemilik situs.</p><code>'+esc(u.accountId)+'</code>';return}
 if(area==='items'||area==='products')return listCatalog(board,area==='items')
 return reportPanel(board,area)
}
function bindSearch(render){
 const input=el('#filter')
 input.oninput=()=>render(input.value.toLowerCase().trim())
 el('#find').onclick=()=>{input.focus();input.oninput()}
 el('#clear').onclick=()=>{input.value='';input.oninput()}
}
const matches=(p,q)=>Object.values(p).some(v=>String(v??'').toLowerCase().includes(q))
function actions(board,rows,edit,remove){
 board.querySelectorAll('[data-edit]').forEach(b=>b.onclick=()=>edit(rows[b.dataset.edit]))
 board.querySelectorAll('[data-delete]').forEach(b=>b.onclick=async()=>{
  const p=rows[b.dataset.delete]
  if(!confirm('Hapus “'+p.name+'”?'))return
  try{await remove(p);refreshPanel()}catch(e){panel('Tidak dapat menghapus',esc(e.message))}
 })
}
async function listCatalog(board,items){
 const {products}=layoutOnly?{products:[]}:await api('admin-products')
 const roots=products.filter(p=>!p.parent_id)
 const parents=roots.filter(p=>p.method!=='direct')
 const parent=parents.find(p=>p.id===url.searchParams.get('parent'))?.id||parents[0]?.id||''
 const all=items?products.filter(p=>p.parent_id===parent):roots
 const stats={'Total produk':roots.length,'Total terjual':products.reduce((n,p)=>n+p.sold,0),'Produk aktif':roots.filter(p=>p.active).length,'Rata harga':money(Math.round(roots.reduce((n,p)=>n+p.price,0)/(roots.length||1)))}
 const select=`<select id="parent" aria-label="Produk induk">${parents.map(p=>'<option value="'+esc(p.id)+'" '+(p.id===parent?'selected':'')+'>'+esc(p.name)+' — '+(p.method==='list'?'List Produk':'List Produk 2')+'</option>').join('')||'<option>Belum ada produk koleksi</option>'}</select>`
 board.innerHTML=`<div class="toolbar"><h1>${items?'Item Koleksi':'Daftar Produk'}</h1>${items?select:searchTools}<button id="add">＋ Tambah${items?' Item':''}</button></div>${items?'':metrics(stats)}<div id="listing"></div>`
 const edit=p=>productForm(p,parent,items)
 el('#add').onclick=()=>items&&!parent&&!layoutOnly?panel('Pilih produk induk','<p>Buat produk dengan metode List Produk atau List Produk 2 terlebih dahulu.</p><a href="?tab=products&add=1">Tambah produk</a>'):edit({})
 if(items)el('#parent').onchange=e=>location.assign('?tab=items&parent='+encodeURIComponent(e.target.value))
 const draw=q=>{
  const rows=all.filter(x=>matches(x,q))
  const heads=items?['Gambar','Nama','Harga','Coret','Stok','Terjual','Poin','Demo/Panduan','Urutan','Aksi']:['Urut','Gambar','Nama Produk','Metode','Harga','Stok','Terjual','Poin','Aksi']
  el('#listing').innerHTML=table(heads,rows.map((p,i)=>{
   const pic='<td>'+ (picture(p)||'—')+'</td><td><b>'+esc(p.name)+'</b>'+(p.active?'':'<small>Nonaktif</small>')+'</td>'
   const nums=`<td>${p.stock}</td><td>${p.sold}</td><td><em>${p.points}</em> pts</td>`
   return '<tr>'+(items?pic+'<td>'+money(p.price)+'</td><td>'+money(p.old_price)+'</td>'+nums+'<td>'+links(p)+'</td><td>'+p.position+'</td>':'<td><button title="Atur urutan" data-edit="'+i+'">'+p.position+' ≡</button></td>'+pic+'<td><span class="method '+p.method+'">'+({direct:'Direct',list:'Koleksi',list2:'List 2'})[p.method]+'</span></td><td>'+money(p.price)+'</td>'+nums)+'<td>'+editBtns(i)+'</td></tr>'
  }),layoutOnly?'Pratinjau tanpa data.':q?'Tidak ada hasil.':items?'Belum ada item. Klik “Tambah Item” untuk menambah.':'Belum ada produk. Klik “Tambah” untuk menambah.')
  actions(board,rows,edit,p=>api('admin-products',{id:p.id,revision:p.revision,remove:true}))
 }
 draw('')
 if(!items)bindSearch(draw)
 if(layoutOnly)board.querySelectorAll('.metrics strong').forEach(x=>x.textContent='—')
 if(!layoutOnly&&url.searchParams.has('add')){history.replaceState(null,'','?tab=products');edit({})}
}
async function reportPanel(board,area){
 const path='admin-panel?area='+area
 const {rows}=await api(path)
 const edit=['sections','vip','rewards','canva','capcut'].includes(area)
 const obj=fields[area]
 const cols=obj?Object.keys(obj):Object.keys(rows[0]||{})
 const labels=obj?Object.values(obj):cols
 const newRecord=p=>otherForm(area,p)
 board.innerHTML=`<div class="toolbar"><h1>${menus[area]}</h1>${area==='overview'?'':searchTools}<button id="reload">Refresh</button><button id="csv">CSV</button>${edit?'<button id="add">＋ Tambah</button>':''}</div><div id="listing"></div>`
 el('#reload').onclick=()=>location.reload()
 if(edit)el('#add').onclick=()=>newRecord({})
 function draw(q){
  const data=rows.filter(r=>matches(r,q))
  el('#csv').disabled=!data.length;el('#csv').onclick=()=>csv(data)
  if(area==='overview'){el('#listing').innerHTML=metrics({...rows[0],Pendapatan:money(rows[0].Pendapatan)})+'<div class="shortcuts"><a href="?tab=products&add=1">＋ Tambah Produk</a><a href="?tab=items">Item Koleksi →</a></div>';return}
  const membership=['canva','capcut'].includes(area)
  const today=new Date(Date.now()+25200000).toISOString().slice(0,10)
  const cells=data.map((r,i)=>'<tr>'+cols.map(k=>'<td>'+esc(r[k]??'—')+'</td>').join('')+(membership?'<td>'+(r.end<today?'Selesai':r.start>today?'Terjadwal':'Aktif')+'</td>':'')+(edit?'<td>'+editBtns(i)+'</td>':'')+'</tr>')
  el('#listing').innerHTML=table([...labels,...(membership?['Status']:[]),...(edit?['Aksi']:[])],cells)
  if(edit)actions(board,data,newRecord,p=>api(path,{...p,remove:true}))
 }
 draw('')
 if(area!=='overview'){el('#filter').placeholder='Cari...';bindSearch(draw)}
 if(area==='vip'){
  const rank=await api('admin-panel?area=ranking')
  board.insertAdjacentHTML('beforeend','<h2>Pembelian terverifikasi</h2>'+table(['Nama','WhatsApp','Pembelian','Total'],rank.rows.map(r=>'<tr>'+Object.values(r).map(x=>'<td>'+esc(x)+'</td>').join('')+'</tr>')))
 }
}
window.addEventListener('storage',e=>{if(e.key==='mp-new-catalog'&&['/','/semua-produk/'].includes(location.pathname))location.reload()})

