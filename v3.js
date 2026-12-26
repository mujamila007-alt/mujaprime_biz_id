async function muja(action,data={},path='/api/v3'){
 const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action}),cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw Object.assign(new Error(result.error||'Permintaan gagal.'),{status:response.status});
 return result;
}
const rupiahV3=n=>'Rp'+Number(n).toLocaleString('id-ID');
const statusV3={waiting:'Menunggu pembayaran',review:'Bukti sedang diperiksa',paid:'Lunas',rejected:'Bukti ditolak',expired:'Kedaluwarsa'};
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
