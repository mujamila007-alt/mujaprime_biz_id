
const methods={direct:'Langsung ke Detail',list:'Koleksi (List Produk)',list2:'Koleksi (List Produk 2 + Panduan)'}
const destinations={'status-aktif':'Status Aktif (Join Canva)','status-whatsapp':'Status WhatsApp (Chat Admin)','status-whatsapp-admin2':'Status WhatsApp Chat Admin 2'}
const fields={sections:{tag:'Label',name:'Judul',note:'Keterangan',position:'Urutan',status:'Status'},canva:{name:'Nama',wa:'WhatsApp',email:'Email',plan:'Paket',start:'Mulai',end:'Aktif sampai',note:'Catatan'},vip:{name:'Nama',wa:'WhatsApp',count:'Pembelian',vip:'VIP'},rewards:{name:'Nama Produk',points:'Poin dibutuhkan',stock:'Stok',image:'URL Gambar',note:'Deskripsi',status:'Status'},redeems:{name:'Nama',wa:'WhatsApp',reward:'Hadiah',points:'Poin',status:'Status'},installs:{first:'Pertama dibuka',last:'Terakhir dibuka',version:'Versi',opens:'Dibuka',brand:'Merek',model:'Model'},chat:{time:'Waktu',visitor:'Pengunjung',page:'Halaman',message:'Pesan',answer:'Balasan AI'}}
fields.capcut=fields.canva
const options=(choices,value)=>Object.entries(choices).map(([key,label])=>`<option value="${esc(key)}" ${String(value)===key?'selected':''}>${esc(label)}</option>`).join('')
const field=(p,k,label,type='text',wide=false)=>`<label class="${wide?'wide':''}">${label}${typeof type==='object'?'<select name="'+k+'">'+options(type,p[k])+'</select>':type==='textarea'?'<textarea name="'+k+'" rows="3" maxlength="8000">'+esc(p[k]??'')+'</textarea>':'<input name="'+k+'" type="'+type+'" value="'+esc(p[k]??'')+'" '+(type==='number'?'min="0" max="'+(k==='rating'?5:k==='discount'?100:999999999)+'" step="'+(k==='rating'?0.1:1)+'"':'')+(['name','price','stock','start','end','points'].includes(k)?' required':'')+'>'}</label>`
async function upload(file){
 if(!file||!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>1.5*1024*1024)throw Error('Pilih JPG, PNG atau WebP hingga 1,5 MB.')
 const img=await createImageBitmap(file)
 const cv=document.createElement('canvas')
 const ratio=Math.min(1,1152/Math.max(img.width,img.height))
 cv.width=Math.max(1,Math.round(img.width*ratio));cv.height=Math.max(1,Math.round(img.height*ratio))
 cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);img.close()
 for(const quality of [.91,.78,.6,.4]){const src=cv.toDataURL('image/webp',quality);if(src.startsWith('data:image/webp;')&&src.length<710000)return src}
 throw Error('Gambar terlalu besar setelah kompresi.')
}
function refreshPanel(){
 try{localStorage.setItem('mp-new-catalog',Date.now())}catch{}
 location.reload()
}
function openForm(title,content,save){
 modal.classList.add('mp-edit')
 modal.onclose=()=>modal.classList.remove('mp-edit')
 panel(title,'<form>'+content+'<div class="wide err" role="alert"></div><button type="button" data-do="close">Batal</button><button type="submit">Simpan</button></form>')
 if(layoutOnly){modal.querySelectorAll('form input,form select,form textarea,form button:not([data-do])').forEach(n=>n.disabled=true);modal.querySelector('.err').textContent='Pratinjau tanpa akses penyimpanan.'}
 modal.scrollTop=0
 const f=modal.querySelector('form')
 f.onsubmit=async e=>{
  e.preventDefault();if(layoutOnly)return
  const btn=f.querySelector('[type=submit]')
  btn.disabled=true
  try{await save(Object.fromEntries(new FormData(f)));refreshPanel()}
  catch(error){f.querySelector('.err').textContent=error.message;btn.disabled=false}
 }
 return f
}
function productForm(record,parent,items){
 const p={price:0,stock:0,points:0,active:1,kind:'Produk',method:'direct',sold:0,position:0,...record}
 const f=(k,label,t,w)=>field(p,k,label,t,w)
 let image=p.image||''
 const markup=f('name',items?'Nama Item *':'Nama Produk *','text',true)+
 f('price','Harga (Rp) *','number')+f('old_price','Harga Coret (Rp)','number')+f('discount','Diskon (%)','number')+
 (items?f('position','Urutan','number')+f('stock','Jumlah Stok','number')+f('sold','Jumlah Terjual','number')+f('points','★ Poin Reward','number'):
 f('rating','Rating','number')+f('kind','Kategori')+f('category','Group / Kategori Utama')+f('method','Metode Produk',methods)+f('guide','URL Panduan (khusus List Produk 2)'))+
 f('destination','Halaman Tujuan Setelah Bayar',destinations,items)+
 (items?'':f('stock','Jumlah Stock *','number'))+
 `<div class="wide media">Gambar ${items?'Item':'Produk'}<div class="imgtabs"><button type="button" id="byUrl">URL Gambar</button><button type="button" id="byFile">Upload File</button></div><input aria-label="URL gambar" id="picUrl" type="url" placeholder="https://..." value="${esc(image.startsWith('https:')?image:'')}"><input aria-label="Upload gambar" type="file" hidden id="picFile" accept="image/jpeg,image/webp,image/png"><div id="preview"></div><small>JPG, PNG, WebP · Maksimal 1,5 MB</small></div>`+
 (items?f('demo','URL Demo / URL Panduan Item (Opsional)','text',true):'')+f('description','Deskripsi','textarea',true)+f('active','Status',{1:'Aktif',0:'Nonaktif'},true)+
 (items?'':f('points','★ Poin yang Didapat','number')+f('position','Urutan','number'))
 const form=openForm((p.id?'Edit ':'Tambah ')+(items?'Item Koleksi':'Produk'),markup,async data=>{
  const b={...p,...data,id:p.id||'',image,parent_id:items?parent:'',method:items?'direct':data.method,guide:data.guide||'',demo:data.demo||'',category:data.category||'',kind:data.kind||'Produk'}
  for(const k of ['price','old_price','discount','rating','points','position','stock','sold','active'])b[k]=Number(b[k]||0)
  if(!b.price&&b.method==='direct')throw Error('Harga produk langsung atau item harus lebih dari nol.')
  await api('admin-products',b)
 })
 const input=el('#picUrl'),file=el('#picFile'),preview=el('#preview'),submit=form.querySelector('[type=submit]')
 function mode(local){input.hidden=local;input.disabled=local||layoutOnly;file.hidden=!local;el('#byFile').classList.toggle('chosen',local);el('#byUrl').classList.toggle('chosen',!local)}
 function display(){
  preview.innerHTML=''
  if(!image)return
  const img=new Image();img.referrerPolicy='no-referrer';img.src=image
  const btn=document.createElement('button');btn.type='button';btn.textContent='Hapus'
  btn.onclick=()=>{image='';file.value='';input.value='';display()}
  preview.append(img,btn)
 }
 mode(image.startsWith('/media/'));display()
 el('#byUrl').onclick=()=>mode(false)
 el('#byFile').onclick=()=>mode(true)
 input.oninput=()=>{image=input.value.trim();if(!image||/^https:\/\//i.test(image))display()}
 file.onchange=async()=>{
  if(!file.files.length||layoutOnly)return
  submit.disabled=true
  try{image=await upload(file.files[0]);input.value='';display()}
  catch(e){preview.textContent=e.message;file.value='';return}
  finally{submit.disabled=false}
 }
}
function otherForm(area,p={}){
 const markup=Object.entries(fields[area]).map(([k,title])=>field(p,k,title,({status:{Aktif:'Aktif',Nonaktif:'Nonaktif'},vip:{Ya:'Ya',Tidak:'Tidak'},email:'email',start:'date',end:'date',note:'textarea',position:'number',points:'number',stock:'number',count:'number',image:'url'})[k],k==='name'||k==='note')).join('')
 openForm((p.id?'Edit ':'Tambah ')+menus[area],markup,b=>api('admin-panel?area='+area,{...b,id:p.id||''}))
}

