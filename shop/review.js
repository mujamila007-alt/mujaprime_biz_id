import {api,node} from './client.js';
const main=document.querySelector('main');
async function load(){
 const {queue}=await api('?admin=1');
 main.textContent=queue.length?'100 pesanan tertua ditampilkan bila antrean panjang.':'Tidak ada pesanan tertunda.';
 for(const order of queue){
  const box=node(main,'section','');box.className='shopBox';
  node(box,'h2',order.title);
  node(box,'p',order.name+' · '+order.email);
  node(box,'p',order.id+' · '+new Date(order.created).toLocaleString('id-ID',{timeZone:'Asia/Jakarta'})+' WIB');
  node(box,'strong','Rp'+order.amount.toLocaleString('id-ID'));
  const ref=node(box,'input','');ref.placeholder='Referensi bank unik, minimal 6 karakter';
  for(const [state,label] of [['paid','Konfirmasi lunas'],['cancelled','Batalkan pesanan']]){
   node(box,'button',label).onclick=async()=>{
    if(state==='paid'&&!/^[-a-zA-Z0-9_.]{6,80}$/.test(ref.value.trim())){ref.focus();return;}
    if(!confirm(label+' untuk '+order.id+'?'))return;
    try{await api({action:'review',id:order.id,amount:order.amount,state,receipt:ref.value});await load();}
    catch{node(box,'p','Status belum dikonfirmasi. Periksa referensi dan muat ulang.');}
   };
  }
 }
}
load().catch(()=>{main.textContent='Masuk ke admin terlebih dahulu atau periksa ketersediaan layanan.';});
window.addEventListener('pagehide',()=>main.replaceChildren());
window.addEventListener('pageshow',e=>{if(e.persisted)location.reload();});
