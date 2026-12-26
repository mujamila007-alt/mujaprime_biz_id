const get=id=>document.getElementById(id);
function button(parent,title,fn){
 const btn=document.createElement('button');
 btn.textContent=title;btn.className='btn btn-primary';
 btn.onclick=async()=>{
  btn.disabled=true;
  try{await fn()}catch(e){alert(e.message)}finally{btn.disabled=false}
 };
 parent.append(btn);
}
async function login(){
 try{
  await muja('login',{password:get('passwordInput').value},'/api/auth/login');
  get('passwordInput').value='';await refresh();
 }catch(e){alert(e.message)}
}
async function logout(){
 await muja('logout',{},'/api/auth/logout');location.reload();
}
let section='orders';
async function refresh(){
 const data=await muja('admin.list');
 get('loginScreen').style.display='none';get('mainPanel').style.display='block';
 get('summary').textContent=data.stats.members+' pelanggan · '+data.stats.orders+' pesanan · '+rupiahV3(data.stats.revenue)+' diterima';
 const rows=get('rows'),tabs=get('sections');
 tabs.replaceChildren();rows.replaceChildren();
 for(const [key,label] of Object.entries({orders:'Pesanan',users:'Pelanggan',products:'Produk',methods:'Pembayaran',settings:'Pengaturan'})){
  button(tabs,label,()=>{section=key;return refresh()});
 }
 button(tabs,'Muat ulang',refresh);
 if(!data[section].length)rows.textContent='Belum ada data.';
 for(const row of data[section]){
  const card=document.createElement('article'),id=row.id;
  rows.append(card);
  const change=async(action,values)=>{
   if(!confirm('Simpan perubahan untuk '+(row.title||row.name||id)+'?'))return;
   await muja('admin.'+action,{id,...values});await refresh();
  };
  if(section==='settings'){
   card.textContent='Batas pembayaran · '+row.value+' menit';
   button(card,'Ubah waktu',()=>{
    const value=prompt('Durasi pembayaran baru dalam menit (1–1440)');
    if(value)return change('setting',{value:Number(value)});
   });
  }else if(section==='orders'){
   card.textContent=[row.title,row.id,row.member,row.method.toUpperCase(),rupiahV3(row.amount),statusV3[row.state],new Date(row.created).toLocaleString('id-ID')].join(' · ');
   if(row.state==='review')button(card,'Periksa bukti',async()=>{
    const {jpeg}=await muja('admin.proof',{id});
    const img=new Image();img.src=jpeg;img.alt='Bukti pembayaran';await img.decode();card.append(img);
    button(card,'Dana sudah masuk, setujui',()=>change('review',{state:'paid'}));
    button(card,'Tolak bukti',()=>change('review',{state:'rejected'}));
   });
  }else{
   const active=row.active??row.enabled;
   card.textContent=section==='users'?[id,row.name,row.email,row.wa,row.points+' poin'].join(' · '):section==='products'?row.name+' · '+rupiahV3(row.price):id.toUpperCase();
   button(card,active?'Nonaktifkan':'Aktifkan',()=>change(({users:'member',products:'product',methods:'method'})[section],{value:1-active}));
   if(section==='users'||section==='products'){
    const points=section==='users',key=crypto.randomUUID();
    button(card,points?'Sesuaikan poin':'Ubah harga',()=>{
     const value=prompt(points?'Jumlah poin yang ditambah atau dikurangi':'Harga baru (Rp)');
     if(value)return change(points?'points':'price',{value:Number(value),key});
    });
   }
  }
 }
}
refresh().catch(e=>{if(e.status!==403)get('loginScreen').querySelector('.hint').textContent=e.message});
