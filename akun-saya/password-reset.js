// Renders nothing unless the server reports the reset feature as enabled.
const panel=document.getElementById("mp-google-recovery");
async function post(body){
 const r=await fetch("/api/recovery-reset",{method:"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Muja-Reset":"1"},body:JSON.stringify(body)});
 const data=await r.json();if(!r.ok||!data.ok)throw Error(data.code||"RESET_DENIED");return data;
}
let gis;
function loadGoogle(){
 if(window.google?.accounts?.id)return Promise.resolve();
 return gis||=new Promise((resolve,reject)=>{const s=document.createElement("script");s.src="https://accounts.google.com/gsi/client";s.async=true;s.onload=resolve;s.onerror=()=>{gis=null;reject(Error("GOOGLE_SDK"));};document.head.append(s);});
}
function render(){
 const box=document.createElement("details");box.style.cssText="margin:12px 0;text-align:left";
 const title=document.createElement("summary");title.textContent="Lupa kata sandi akun lama?";
 const info=document.createElement("p");info.textContent="Hanya untuk akun yang sudah dikaitkan dengan Google. Kata sandi baru 12–128 karakter.";
 const field=label=>{const l=document.createElement("label"),i=document.createElement("input");l.textContent=label;l.style.display="block";i.type="password";i.autocomplete="new-password";i.minLength=12;i.maxLength=128;i.style.cssText="display:block;width:100%;box-sizing:border-box;padding:10px;margin:4px 0 8px";l.append(i);return [l,i];};
 const [l1,first]=field("Kata sandi baru"),[l2,second]=field("Ulangi kata sandi baru");
 const go=document.createElement("button");go.type="button";go.textContent="Verifikasi dengan Google";
 const holder=document.createElement("div");holder.style.margin="8px 0";
 const status=document.createElement("p");status.setAttribute("role","status");
 box.append(title,info,l1,l2,go,holder,status);panel.append(box);
 const old=document.getElementById("mp-firebase-reset");if(old)old.hidden=true,old.style.display="none";
 go.addEventListener("click",async()=>{
  holder.replaceChildren();
  if(first.value.length<12||first.value.length>128){status.textContent="Kata sandi harus 12–128 karakter.";return;}
  if(first.value!==second.value){status.textContent="Kedua kata sandi tidak sama.";return;}
  go.disabled=true;
  try{
   await loadGoogle();
   const c=await post({action:"challenge"});
   panel.querySelector("[data-google-legacy]")?.remove();
   window.google.accounts.id.initialize({client_id:c.clientId,nonce:c.nonce,auto_select:false,callback:async result=>{
    holder.replaceChildren();go.disabled=true;
    try{
     if(first.value!==second.value)throw Error("MISMATCH");
     await post({action:"reset",credential:result.credential,nonce:c.nonce,password:first.value});
     first.value="";second.value="";status.textContent="Kata sandi diganti. Silakan masuk dengan kata sandi baru.";
    }catch{status.textContent="Reset tidak berhasil. Coba lagi nanti atau hubungi admin.";}
    finally{go.disabled=false;}
   }});
   window.google.accounts.id.renderButton(holder,{theme:"outline",size:"large"});
   status.textContent="Pilih akun Google yang sudah dikaitkan.";
  }catch{status.textContent="Reset belum tersedia. Coba lagi nanti.";}
  finally{go.disabled=false;}
 });
}
if(panel)fetch("/api/recovery-reset",{cache:"no-store"}).then(r=>r.ok?r.json():null).then(d=>{if(d?.enabled)render();}).catch(()=>{});
