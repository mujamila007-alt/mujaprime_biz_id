const view=document.createElement('section');
view.id='memberView';
view.hidden=true;
const container=document.querySelector('main.container');
container.prepend(view);
function add(root,tag,text,style){
 const node=document.createElement(tag);
 if(style)node.className=style;
 node.textContent=text;
 root.append(node);
 return node;
}
export const money=n=>n!=null&&Number.isSafeInteger(Number(n))?'Rp'+Number(n).toLocaleString('id-ID'):'—';
const labels={paid:'Lunas',pending:'Menunggu verifikasi',cancelled:'Dibatalkan',success:'Berhasil'};
function date(value){
 const n=Number(value),d=new Date(n<1e12?n*1000:n);
 return n>0&&Number.isFinite(+d)?d.toLocaleDateString('id-ID',{day:'numeric',month:'short',year:'numeric',timeZone:'Asia/Jakarta'}):'Tanggal belum tersedia';
}
export function clear(){
 view.querySelector('dialog[open]')?.close();
 document.body.classList.remove('shop-account');
 view.hidden=true;view.replaceChildren();container.classList.remove('member-open');}
export function show(data,exit,store=false){
 clear();
 if(store)renderAccount(data,exit);
 else{
 const top=add(view,'header','','profile');
 const name=data.name||'Pelanggan';
 add(top,'span',Array.from(name.trim())[0]?.toUpperCase()||'M','avatar');
 const info=add(top,'div','','info');
 add(info,'div','MUJA PRIME  /  AKUN SAYA','label');
 add(info,'h1',name);
 add(info,'small',data.accountStatus==='active'?'Anggota lama · Aktif':'Status belum terverifikasi');
 add(top,'button','Keluar').onclick=exit;
 const grid=add(view,'div','','cards');
 function card(title,value,detail){
  const box=add(grid,'article','');
  add(box,'h2',title);add(box,'div',value,'metric');add(box,'small',detail);
 }
 card('Profil',data.email||'Email belum tersedia',data.id?'ID anggota · '+data.id+(data.phoneEnd?' · WhatsApp ••••'+data.phoneEnd:''):'');

  card('Poin historis',data.historicalPoints??'—','Penukaran belum tersedia');
  card('Saldo',data.balanceStatus==='missing'?'Belum tersedia':'Belum terverifikasi','Saldo arsip belum bisa digunakan');
 }
 const history=add(view,'article','');
 add(history,'h2','Riwayat pesanan');
 if(!data.orders?.length)add(history,'p',Array.isArray(data.orders)?'Belum ada pesanan.':'Riwayat belum tersedia. Coba lagi nanti.');
 else{
  add(history,'small','Maksimal 20 pesanan terbaru');
  for(const o of data.orders){
   const row=add(history,'div','','item'),left=add(row,'div','');
   add(left,'strong',o.product||o.title||'Produk');
   add(left,'small',date(o.created)+' · '+(o.quantity??1)+' item');
   if(o.id)add(left,'small',o.id);
   const right=add(row,'div','','price');
   add(right,'strong',money(o.amount));
   add(right,'small',Object.hasOwn(labels,o.state)?labels[o.state]:'Belum dikonfirmasi',o.state==='paid'?'paid':'');
  }
 }
 if(store)history.classList.add('shop-orders');
 if(data.transfer){
  const pay=add(view,'article','');
  add(pay,'h2','Petunjuk pembayaran');
  add(pay,'p',data.transfer).style.whiteSpace='pre-line';
  const pending=data.orders.find(o=>o.state==='pending');
  if(pending){
   const link=add(pay,'a','Hubungi admin untuk pembayaran');
   link.href='https://wa.me/6285148247382?text='+encodeURIComponent('Halo MUJA PRIME, mohon petunjuk pembayaran untuk pesanan '+pending.id+' sejumlah '+money(pending.amount)+'.');
   link.target='_blank';link.rel='noopener noreferrer';
  }
  add(pay,'small','Gunakan nomor pesanan sebagai referensi. Admin memeriksa dana masuk sebelum menandai lunas.');
 }
 if(!store)add(view,'p','Akun lama hanya untuk melihat arsip. Untuk berbelanja, keluar lalu pilih Daftar atau Masuk ke toko. Penukaran poin belum tersedia.');
 add(view,'a','Lihat produk').href='/semua-produk/';
 container.classList.add('member-open');
 view.hidden=false;
}

// Use the original account components with shop data only. Never reuse the
// hidden archive's values, inline actions, element IDs or session handlers.
function component(selector){
 const part=document.querySelector(selector).cloneNode(true);
 for(const el of [part,...part.querySelectorAll('*')]){
  if(el.id){el.dataset.field=el.id;el.removeAttribute('id')}
  for(const attr of [...el.attributes])if(attr.name.startsWith('on'))el.removeAttribute(attr.name);
 }
 return part;
}
function renderAccount(data,exit){
 const template='#registeredState ';
 const name=data.name||'Pelanggan';
 const hero=component(template+'.hero-profile');
 const actions=component(template+'.quick-actions-grid');
 const personal=component(template+'.section-card');
 const field=(parent,id)=>parent.querySelector('[data-field="'+id+'"]');
 const avatar=field(hero,'profileAvatar');
 avatar.removeAttribute('style');
 avatar.removeAttribute('title');
 avatar.textContent=Array.from(name.trim())[0]?.toUpperCase()||'M';
 hero.querySelector('input')?.remove();
 field(hero,'profileName').textContent=name;
 field(hero,'memberSinceText').textContent=data.created?'Sejak '+date(data.created):'Anggota aktif';
 field(hero,'userPoin').textContent=Number.isSafeInteger(data.points)?String(data.points):'Belum tersedia';
 for(const [id,value] of Object.entries({infoName:name,infoWa:data.wa||'Belum tersedia',infoEmail:data.email||'Belum tersedia',infoDate:date(data.created)})){
  field(personal,id).textContent=value;
 }
 view.append(hero,actions,personal);
 document.body.classList.add('shop-account');
 const settings=actions.querySelector('button');
 settings.type='button';
 settings.onclick=()=>openAccountSettings(data,exit);
}
function openAccountSettings(data,exit){
 const dialog=add(view,'dialog','','shop-settings');
 dialog.setAttribute('aria-label','Pengaturan Akun');
 dialog.addEventListener('close',()=>dialog.remove(),{once:true});
 const head=add(dialog,'div','','shop-head');
 add(head,'h2','Pengaturan Akun');
 const close=add(head,'button','×');
 close.setAttribute('aria-label','Tutup pengaturan');
 close.onclick=()=>dialog.close();
 const body=add(dialog,'div','','shop-body');
 const menu=add(body,'div','','shop-menu');
 const panel=add(body,'div','','setting-card');
 function select(tab){
  for(const button of menu.children)button.setAttribute('aria-pressed',String(button.textContent===tab));
  panel.replaceChildren();
  if(tab==='Profil'){
   add(panel,'h2',data.name||'Pelanggan');
   add(panel,'p',data.email||'');
   add(panel,'button','Keluar dari Akun','btn-logout').onclick=exit;
  }else if(tab==='Pesanan'){
   panel.append(view.querySelector('.shop-orders').cloneNode(true));
  }else if(tab==='Tukar Poin'){
   add(panel,'h2','Tukar Poin');
   add(panel,'a','Buka Tukar Poin').href='/tukar-point/';
  }else{
   const colors=tab==='Tema Warna';
   add(panel,'h2',tab);
   const choices=component(colors?'#settingsPanelTheme .color-grid':'#settingsPanelLanguage .lang-grid');
   for(const choice of choices.querySelectorAll('button')){
    choice.onclick=()=>{
     if(colors)window.selectColorTheme(choice.dataset.color);
     else window.selectLanguage(choice.dataset.lang);
    };
   }
   panel.append(choices);
  }
 }
 for(const tab of ['Profil','Tema Warna','Bahasa','Pesanan','Tukar Poin']){
  add(menu,'button',tab).onclick=()=>select(tab);
 }
 select('Profil');
 dialog.showModal();
}
