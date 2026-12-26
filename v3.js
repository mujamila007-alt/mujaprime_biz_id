// Only the customer flow uses this KDF. Send its output over HTTPS once per request.
async function customerCredential(email,password){
 if(typeof password!=='string'||password.length<10||password.length>128)throw Error('Gunakan 10–128 karakter untuk kata sandi.');
 if(!globalThis.crypto?.subtle)throw Error('Buka situs melalui HTTPS di browser terbaru.');
 const enc=new TextEncoder();
 const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits']);
 const salt=enc.encode('mujaprime.biz.id/v3/pbkdf2-v1/'+email.trim().toLowerCase());
 const bits=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',iterations:600000,salt},key,256);
 return Array.from(new Uint8Array(bits),n=>n.toString(16).padStart(2,'0')).join('');
}
async function muja(action,data={},path='/api/v3'){
 const response=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action}),cache:'no-store'});
 const result=await response.json();
 if(!response.ok)throw Object.assign(new Error(result.error||'Permintaan gagal.'),{status:response.status});
 return result;
}
const rupiahV3=n=>'Rp'+Number(n).toLocaleString('id-ID');
const statusV3={waiting:'Menunggu pembayaran',review:'Bukti sedang diperiksa',paid:'Lunas',rejected:'Bukti ditolak',expired:'Kedaluwarsa'};
window.addEventListener('pageshow',event=>{if(event.persisted)location.reload()});
