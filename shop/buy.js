import {api,query,node} from './client.js';
export async function buy(id,price){
 const btn=document.querySelector('.buy-card .btn-buy');
 const data=await api(query(id));
 if(!data.checkout||!btn?.isConnected)return;
 if(!data.offer||data.offer.price!==price){
  btn.textContent='Paket belum tersedia. Periksa kembali stok dan harga.';
  return;
 }
 const reward=document.querySelector('.poin-banner .poin-header');
 if(reward)reward.hidden=true;
 if(reward)reward.style.display='none';
 const notice=document.getElementById('shopNotice');if(notice)notice.textContent='Pembayaran melalui transfer dan verifikasi admin. Penukaran poin belum tersedia.';
 btn.disabled=false;btn.classList.remove('disabled');
 btn.textContent=data.user?'Beli sekarang':'Masuk atau daftar untuk membeli';
 btn.onclick=()=>{
  if(!data.user){location.assign('/akun-saya/?produk='+encodeURIComponent(id));return;}
  if(data.orders.some(o=>o.state==='pending')){location.assign('/akun-saya/');return;}
  btn.disabled=true;
  const box=document.createElement('section');box.className='shopBox';btn.after(box);
  node(box,'h2','Konfirmasi pesanan');
  node(box,'p',data.offer.name+' × 1');
  node(box,'strong','Total Rp'+price.toLocaleString('id-ID'));
  node(box,'p','Setelah memesan, buka Akun Saya untuk meminta instruksi pembayaran dari admin. Satu pesanan aktif per akun.');
  const key=crypto.randomUUID(),submit=node(box,'button','Buat pesanan'),cancel=node(box,'button','Batal');
  cancel.onclick=()=>{box.remove();btn.disabled=false;};
  submit.onclick=async()=>{
   submit.disabled=cancel.disabled=true;
   try{await api({action:'order',id:key,product:id,price});location.assign('/akun-saya/');}
   catch{box.replaceChildren();node(box,'p','Pesanan belum terkonfirmasi. Periksa Akun Saya sebelum mencoba lagi.');node(box,'a','Akun Saya').href='/akun-saya/';}
  };
 };
}
