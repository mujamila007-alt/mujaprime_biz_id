(() => {
  const root = document.getElementById('googleMemberLogin');
  if (!root) return;
  const button = document.createElement('div');
  const message = document.createElement('div');
  message.setAttribute('role','status');
  button.style.cssText='display:flex;justify-content:center;margin:14px auto';
  const post = async body => {
    const response = await fetch('/api/db',{
      method:'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/json','X-Muja-Google':'1'},
      body:JSON.stringify(body)
    });
    return response.json();
  };

  async function login(credential,password) {
    try {
      const result = await post({action:'member:google-login',credential,password});
      if (result.ok && result.user) {
        location.reload();
        return;
      }
      if (result.code==='LINK_REQUIRED') {
        const form = document.createElement('form');
        form.innerHTML = '<p></p><input required type="password" autocomplete="current-password" maxlength="128" aria-label="Password MUJA PRIME" placeholder="Password MUJA PRIME" style="width:100%;box-sizing:border-box;padding:12px;border:1px solid #aaa;border-radius:12px;margin:8px 0"><button type="submit">Tautkan dan masuk</button> <button type="button">Batal</button>';
        form.querySelector('p').textContent='Untuk menautkan '+result.email+', masukkan password MUJA PRIME sekali. Jangan gunakan password Google.';
        const input=form.querySelector('input');
        const submit=form.querySelector('button');
        submit.className=document.querySelector('#loginBtn, #loginSubmitBtn').className;
        form.lastElementChild.onclick=()=>{ form.remove(); message.textContent=''; button.style.display='flex'; };
        form.onsubmit=async event=>{
          event.preventDefault();
          submit.disabled=true;
          await login(credential,input.value);
          input.value='';
          submit.disabled=false;
        };
        button.style.display='none';
        message.textContent='';
        root.insertBefore(form,message);
        input.focus();
        return;
      }
      message.textContent=result.error||'Login Google gagal. Silakan coba lagi.';
    } catch {
      message.textContent='Koneksi terganggu. Coba lagi atau masuk dengan email.';
    }
  }

  const observer=new IntersectionObserver(async entries=>{
    if (!entries.some(entry=>entry.isIntersecting)) return;
    observer.disconnect();
    try {
      const {clientId}=await post({action:'member:google-config'});
      if (!clientId) return;
      const script=document.createElement('script');
      script.src='https://accounts.google.com/gsi/client';
      script.onload=()=>{
        const googleId=window.google.accounts.id;
        googleId.initialize({client_id:clientId,callback:({credential})=>login(credential)});
        root.append(button,message);
        googleId.renderButton(button,{type:'standard',size:'large',theme:'outline',shape:'pill',locale:'id',text:'signin_with'});
      };
      document.head.append(script);
    } catch { /* Password sign-in stays available. */ }
  }, {rootMargin:"600px"});
 
  observer.observe(document.querySelector('#loginBtn, #loginSubmitBtn'));
})();
