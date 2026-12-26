const get=id=>document.getElementById(id);
function button(parent,title,fn){
 const btn=document.createElement('button');
 btn.textContent=title;btn.className='btn btn-primary';
 btn.onclick=async()=>{
  btn.disabled=true;
  try{await fn()}catch(e){alert(e.message)}finally{btn.disabled=false}
 };
 parent.append(btn);return btn;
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

const pages={
 orders:['Pesanan','🧾'],users:['Pelanggan','👤'],products:['Produk','📦'],
 methods:['Pembayaran','💳'],rewards:['Hadiah poin','🎁'],redemptions:['Penukaran','⭐'],
 vouchers:['Voucher','🎟'],history:['Riwayat transaksi','🕘'],settings:['Pengaturan','⚙']
};
let section='orders',offset=0,sequence=0,timer;
function toggleAdminSidebar(){
 const open=get('mainPanel').classList.toggle('nav-expanded');
 document.querySelector('.admin-sidebar-brand').setAttribute('aria-expanded',open);
}
function pending(count){
 get('pending').textContent=count?count+' bukti menunggu verifikasi. Buka Pesanan untuk memeriksa.':'Tidak ada bukti baru.';
}
async function createItem(){
 const name=prompt(section==='rewards'?'Nama hadiah':'Nama voucher poin');
 if(!name)return;
 const value=Number(prompt('Jumlah poin'));
 if(!value)return;
 const id=crypto.randomUUID();
 if(section==='rewards')await muja('admin.newReward',{id,name,value});
 else{
  const days=Number(prompt('Berlaku berapa hari?'));
  if(!days)return;
  const code=crypto.randomUUID().replaceAll('-','').toUpperCase();
  await muja('admin.newVoucher',{id,name,value,days,code});
  prompt('Simpan kode voucher sekali pakai ini sekarang.',code);
 }
 await refresh();
}
async function refresh(){
 const seq=++sequence;
 const data=await muja('admin.list',{section,offset});
 if(seq!==sequence)return;
 get('loginScreen').style.display='none';get('mainPanel').style.display='grid';
 const stats=data.stats;
 get('dashUsers').textContent=stats.members;get('dashProducts').textContent=stats.products;
 get('dashOrders').textContent=stats.orders;get('dashRevenue').textContent=rupiahV3(stats.revenue);
 pending(stats.pending);
 if(!timer)timer=setInterval(async()=>{
  if(document.hidden)return;
  try{pending((await muja('admin.pending')).pending)}
  catch(e){if(e.status===403)location.reload();else get('pending').textContent='Gagal memeriksa bukti baru. Muat ulang.'}
 },60000);
 get('summary').textContent=pages[section][0];
 const rows=get('rows'),tabs=get('sections'),tools=get('tools');
 tabs.replaceChildren();rows.replaceChildren();tools.replaceChildren();
 for(const [key,[label,icon]] of Object.entries(pages)){
  const tab=button(tabs,label,()=>{
   section=key;offset=0;
   if(matchMedia('(max-width:760px)').matches&&get('mainPanel').classList.contains('nav-expanded'))toggleAdminSidebar();
   return refresh();
  });
  tab.className='tab'+(section===key?' active':'');
  tab.dataset.tab=key;tab.title=label;tab.setAttribute('aria-label',label);
  const mark=document.createElement('span'),text=document.createElement('span');
  mark.className='nav-icon';mark.textContent=icon;text.className='nav-label';text.textContent=label;
  tab.replaceChildren(mark,text);
 }
 button(tools,'Muat ulang',refresh);
 if(offset)button(tools,'Sebelumnya',()=>{offset-=50;return refresh()});
 if(data.more)button(tools,'Berikutnya',()=>{offset+=50;return refresh()});
 if(['rewards','vouchers'].includes(section))button(tools,section==='rewards'?'Tambah hadiah':'Buat voucher',createItem);
 if(!data[section].length)rows.textContent='Belum ada data.';
 for(const row of data[section]){
  const card=document.createElement('article'),id=row.id;
  rows.append(card);
  const change=async(action,values)=>{
   if(!confirm('Simpan perubahan untuk '+(row.title||row.name||id)+' · '+(values.value??values.days??values.state??'dikirim')+'?'))return;
   await muja('admin.'+action,{id,...values});await refresh();
  };
  if(section==='history'){
   card.textContent=[new Date(row.created).toLocaleString('id-ID'),row.action,row.target].join(' · ');
  }else if(section==='redemptions'){
   card.textContent=[row.title,row.email,row.cost+' poin',row.delivered?'Dikirim':'Menunggu admin'].join(' · ');
   if(!row.delivered)button(card,'Tandai sudah dikirim',()=>change('deliver',{}));
  }else if(section==='vouchers'||section==='rewards'){
   const voucher=section==='vouchers';
   card.textContent=row.title+' · '+(voucher?row.points:row.cost)+' poin'+(voucher?' · '+(row.used?'Sudah dipakai':'Berlaku sampai '+new Date(row.expires).toLocaleDateString('id-ID')):'');
   if(!row.used)button(card,row.active?'Nonaktifkan':'Aktifkan',()=>change(voucher?'voucher':'reward',{value:1-row.active}));
  }else if(section==='settings'){
   card.textContent='Batas pembayaran · '+row.value+' menit';
   button(card,'Ubah waktu',()=>{
    const value=prompt('Durasi pembayaran baru dalam menit (1–1440)');
    if(value)return change('setting',{value:Number(value)});
   });
  }else if(section==='orders'){
   card.textContent=[row.title,row.id,row.customer,row.method.toUpperCase(),rupiahV3(row.amount),statusV3[row.state],new Date(row.created).toLocaleString('id-ID')].join(' · ');
   if(row.revokedAt)card.append(' · User Join dicabut');
   else if(row.accessUntil){
    card.append(' · User Join sampai '+new Date(row.accessUntil).toLocaleDateString('id-ID'));
    if(row.accessUntil>Date.now())button(card,'Cabut User Join',()=>change('revokeJoin',{state:'cabut akses di toko'}));
   }else if(row.state==='paid'&&row.teamEligible)button(card,'Aktifkan User Join',()=>{
    const days=Number(prompt('Khusus pesanan Canva Tim. Masukkan masa aktif dalam hari.'));
    if(days)return change('join',{days});
   });
   if(row.state==='review')button(card,'Periksa bukti',async()=>{
    if(card.querySelector('img'))return;
    const {jpeg}=await muja('admin.proof',{id});
    const img=new Image();img.src=jpeg;img.alt='Bukti pembayaran';await img.decode();card.append(img);
    button(card,'Dana sudah masuk, setujui',()=>change('review',{state:'paid'}));
    button(card,'Tolak bukti',()=>change('review',{state:'rejected'}));
   });
  }else{
   const active=row.active??row.enabled;
   card.textContent=section==='users'?[id,row.name,row.email,row.wa,row.points+' poin',rupiahV3(row.wallet)].join(' · '):section==='products'?row.name+' · '+rupiahV3(row.price)+' · Stok awal '+row.stock:id.toUpperCase();
   button(card,active?'Nonaktifkan':'Aktifkan',()=>change(({users:'member',products:'product',methods:'method'})[section],{value:1-active}));
   if(section==='users'||section==='products'){
    const points=section==='users',key=crypto.randomUUID();
    const walletKey=crypto.randomUUID();
    button(card,points?'Sesuaikan saldo':'Ubah stok awal',()=>{
     const value=prompt(points?'Perubahan saldo rupiah (+ atau −)':'Stok awal termasuk pesanan yang sudah terjual');
     if(value)return change(points?'wallet':'stock',{value:Number(value),key:walletKey});
    });
    button(card,points?'Sesuaikan poin':'Ubah harga',()=>{
     const value=prompt(points?'Jumlah poin yang ditambah atau dikurangi':'Harga baru (Rp)');
     if(value)return change(points?'points':'price',{value:Number(value),key});
    });
   }
  }
 }
}
refresh().catch(e=>{if(e.status!==403)get('loginScreen').querySelector('.hint').textContent=e.message});
