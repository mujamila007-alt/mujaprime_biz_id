import {restored} from './google-recovery.js';
import {clear,show} from './member.js';
import {api,node,product,query} from '../shop/client.js';
const view=document.getElementById('memberView');
const back=()=>'/detail-produk?id='+encodeURIComponent(product);
async function start(){
 await restored;
 const data=await api(query(product));
 if(!view.hidden&&data.checkout){
  node(view,'p','Untuk membeli, keluar dari akun arsip lalu pilih Masuk ke toko atau Daftar. Riwayat lama tetap terpisah.');
 }
 if(!view.hidden)return;
 if(data.user){
  const logout=async()=>{
   clear();
   try{await api({action:'logout'});location.reload();}
   catch{location.reload();}
  };
  show({...data.user,accountStatus:'active',orders:data.orders,transfer:data.transfer},logout,true);
  if(product&&data.offer&&!data.transfer)node(view,'a','Lanjutkan pembelian').href=back();
  window.addEventListener('pagehide',clear);
  document.addEventListener('visibilitychange',()=>{
   if(document.hidden)clear();
   else location.reload();
  });
  return;
 }
 const panel=document.getElementById('mp-google-recovery');
 const area=document.createElement('div');
 area.className='shopBox';
 document.getElementById('formRegister').before(area);
 const oldTitle=node(panel,'strong','Akun lama · Arsip');
 panel.prepend(oldTitle);
 node(area,'h2','Akun toko');
 node(area,'small','Masuk dengan Google untuk berbelanja. Riwayat anggota lama tetap terpisah.');
 const name=node(area,'input','');
 name.placeholder='Nama lengkap';name.maxLength=80;name.setAttribute('aria-label','Nama lengkap');
 const btn=node(area,'button','Masuk ke toko');
 btn.type='button';
 const holder=node(area,'div',''),message=node(area,'p','');
 message.setAttribute('role','status');
 let generation=0;
 function mode(){
  generation++;
  panel.querySelector('[data-google-legacy]')?.remove();
  const signup=document.getElementById('formRegister').classList.contains('active');
  name.hidden=!signup;
  btn.textContent=signup?'Daftar dengan Google':'Masuk ke toko';
  holder.replaceChildren();message.textContent='';
  if(signup&&data.registration){
   document.getElementById('accessLead').textContent='Gunakan akun Google milikmu untuk mendaftar.';
   document.getElementById('chooseRegister').style.setProperty('display','none','important');
  }
  panel.hidden=signup;
  area.hidden=signup&&!data.registration;
 }
 for(const id of ['tabReg','tabLogin'])document.getElementById(id).addEventListener('click',mode);
 panel.querySelector('button').addEventListener('click',()=>{generation++;holder.replaceChildren();message.textContent='';});
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',mode);
 else mode();
 btn.onclick=async()=>{
  const current=++generation;
  panel.querySelector('[data-google-legacy]')?.remove();
  const action=name.hidden?'login':'register';
  if(!name.hidden&&!name.value.trim()){name.focus();message.textContent='Isi nama lengkap terlebih dahulu.';return;}
  btn.disabled=true;
  try{
   if(!window.google?.accounts?.id)await new Promise((resolve,reject)=>{
    const script=node(document.head,'script','');script.onload=resolve;script.onerror=reject;script.src='https://accounts.google.com/gsi/client';
   });
   const c=await api({action:'challenge'});
   if(current!==generation)return;
   const label=name.value.trim();
   google.accounts.id.initialize({client_id:c.clientId,nonce:c.nonce,auto_select:false,callback:async result=>{
    try{
     if(current!==generation)return;
     await api({action,nonce:c.nonce,credential:result.credential,name:label});
     location.replace(product?back():'/akun-saya/');
    }catch{message.textContent='Akses toko gagal. Pastikan akun sudah terdaftar atau coba lagi nanti.';}
   }});
   holder.replaceChildren();
   google.accounts.id.renderButton(holder,{theme:'outline',size:'large'});
   message.textContent='Pilih akun Google untuk melanjutkan.';
  }catch{message.textContent='Login toko belum tersedia. Coba lagi.';}
  finally{btn.disabled=false;}
 };
}
start().catch(()=>{
 const panel=document.getElementById('mp-google-recovery');
 const msg=document.createElement('p');
 msg.textContent='Layanan toko belum tersedia. Coba muat ulang halaman.';
 panel.before(msg);
});
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
