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
export function clear(){view.hidden=true;view.replaceChildren();container.classList.remove('member-open');}
export function show(data,exit,store=false){
 clear();
 const top=add(view,'header','','profile');
 const name=data.name||'Pelanggan';
 add(top,'span',Array.from(name.trim())[0]?.toUpperCase()||'M','avatar');
 const info=add(top,'div','','info');
 add(info,'div','MUJA PRIME  /  AKUN SAYA','label');
 add(info,'h1',name);
 add(info,'small',data.accountStatus==='active'?(store?'Anggota aktif · Google':'Anggota lama · Aktif'):'Status belum terverifikasi');
 add(top,'button','Keluar').onclick=exit;
 const grid=add(view,'div','','cards');
 function card(title,value,detail){
  const box=add(grid,'article','');
  add(box,'h2',title);add(box,'div',value,'metric');add(box,'small',detail);
 }
 card('Profil',data.email||'Email belum tersedia',data.id?'ID anggota · '+data.id+(data.phoneEnd?' · WhatsApp ••••'+data.phoneEnd:''):'');
 if(!store){
  card('Poin historis',data.historicalPoints??'—','Penukaran belum tersedia');
  card('Saldo',data.balanceStatus==='missing'?'Belum tersedia':'Belum terverifikasi','Saldo arsip belum bisa digunakan');
 }else card('Akun toko','Google terverifikasi','Pesanan toko terpisah dari arsip anggota lama.');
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
