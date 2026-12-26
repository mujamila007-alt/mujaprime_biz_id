const picture=p=>p.image?'<img alt="" loading="lazy" referrerpolicy="no-referrer" src="'+esc(p.image)+'">':''
const links=p=>['guide','demo'].map(k=>p[k]?'<a rel="noreferrer" target="_blank" href="'+esc(p[k])+'">'+(k==='guide'?'Panduan':'Demo')+'</a> ':'').join('')
async function dashboard(){
 const u=await api('account')
 if(!u?.isAdmin){app.textContent='Akses khusus admin.';return}
 const {products}=await api('admin-products')
 const p=products.find(x=>x.id===url.searchParams.get('edit'))||{}
 const opts=(list,val)=>list.map(([k,v])=>'<option value="'+esc(k)+'" '+(k===val?'selected':'')+'>'+esc(v)+'</option>').join('')
 const field=(key,label,type='text')=>'<label>'+label+'<input type="'+type+'" name="'+key+'" value="'+esc(p[key]??(type==='number'?0:''))+'" '+(type==='number'?'min="0" max="999999999" required':'')+'></label>'
 const parents=products.filter(x=>!x.parent_id&&x.method!=='direct'&&x.id!==p.id)
 app.innerHTML=`<h1>Kelola katalog</h1><div class="grid"><section><div class="row"><h2>Produk dan item</h2><a href="/admin/">+ Tambah</a></div>${products.map(x=>'<article><a href="?edit='+encodeURIComponent(x.id)+'">'+esc(x.name)+'</a><br><small>'+esc(products.find(y=>y.id===x.parent_id)?.name||x.method)+' · '+(x.active?'Aktif':'Nonaktif')+'</small></article>').join('')||'<p>Belum ada produk.</p>'}</section><section><form><h2>${p.id?'Edit produk':'Produk baru'}</h2>${field('name','Nama')}${field('category','Grup produk')}<label>Induk item koleksi<select name="parent_id">${opts([['','Produk utama'],...parents.map(x=>[x.id,x.name])],p.parent_id)}</select></label><label>Metode<select name="method">${opts([['direct','Direct'],['list','List Produk'],['list2','List Produk 2']],p.method)}</select></label>${['price','old_price','stock','points','position'].map((k,i)=>field(k,['Harga','Harga coret','Stok','Poin','Urutan'][i],'number')).join('')}${field('image','Gambar HTTPS','url')}${field('guide','Panduan HTTPS','url')}${field('demo','Demo HTTPS','url')}<label>Tujuan setelah pembayaran<select name="destination">${opts(['status-aktif','status-whatsapp','status-whatsapp-admin2'].map(x=>[x,x]),p.destination)}</select></label><label>Status<select name="active">${opts([['0','Nonaktif'],['1','Aktif']],String(p.active||0))}</select></label><button>Simpan</button><div id="error" role="alert"></div></form></section></div>`
 const f=app.querySelector('form')
 f.elements.parent_id.onchange=()=>{if(f.elements.parent_id.value)f.elements.method.value='direct'}
 f.onsubmit=async e=>{
  e.preventDefault()
  const b=Object.fromEntries(new FormData(f))
  for(const k of ['price','old_price','stock','points','position','active'])b[k]=Number(b[k])
  f.querySelector('button').disabled=true
  try{await api('admin-products',{...b,id:p.id||''});localStorage.setItem('mp-new-catalog',Date.now());location.replace('/admin/')}
  catch(err){document.querySelector('#error').textContent=err.message;f.querySelector('button').disabled=false}
 }
}
window.addEventListener('storage',e=>{if(e.key==='mp-new-catalog'&&location.pathname==='/')location.reload()})
