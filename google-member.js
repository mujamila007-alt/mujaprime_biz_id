(() => {
  const loginRoot=document.getElementById('googleMemberLogin');
  const signupRoot=document.getElementById('googleMemberRegister');
  const chooser=document.getElementById('chooseRegister');
  if (!loginRoot) return;

  async function post(body) {
    const response=await fetch('/api/db',{
      method:'POST', credentials:'same-origin',
      headers:{'Content-Type':'application/json','X-Muja-Google':'1'},
      body:JSON.stringify(body)
    });
    return response.json();
  }

  function render(googleId,root,signup) {
    const options=document.createElement('div');
    const button=document.createElement('div');
    const message=document.createElement('div');
    message.setAttribute('role','status');
    button.style.cssText='display:flex;justify-content:center;margin:14px auto';
    options.append(button);
    root.append(options,message);
    const config={type:'standard',size:'large',theme:'outline',shape:'pill',locale:'id',text:signup?'signup_with':'signin_with'};
    if(chooser){
      // Keep the official Google button aligned after rotation or a window resize.
      const content=chooser.closest('.access-content');
      function resizeButton(){
        const width=Math.min(340,content.clientWidth);
        if(!width||config.width===width)return;
        config.width=width;
        button.replaceChildren();
        googleId.renderButton(button,config);
      }
      resizeButton();
      if(window.ResizeObserver)new ResizeObserver(resizeButton).observe(content);
    }else{
      googleId.renderButton(button,config);
    }

    let revision=0;
    let pending=false;
    let form;
    function reset() {
      revision++;
      form?.remove();
      form=null;
      root.classList.remove('has-prompt');
      options.style.display='';
      message.textContent='';
    }
    document.querySelectorAll('.auth-tab,.use-email').forEach(tab=>tab.addEventListener('click',reset));

    function promptMember(result,credential) {
      const register=result.code==='REGISTRATION_REQUIRED';
      options.style.display='none';
      root.classList.add('has-prompt');
      form=document.createElement('form');
      form.style.cssText='margin:14px 0;text-align:left';
      form.innerHTML='<p style="overflow-wrap:anywhere;margin-bottom:14px"></p>'+
        (register ?
          '<div class="field"><label>Nama lengkap<input name="fullName" required minlength="2" maxlength="80" autocomplete="name"></label></div>'+
          '<div class="field"><label>WhatsApp<input name="phone" type="tel" required inputmode="tel" autocomplete="tel" placeholder="08123456789" maxlength="22"></label></div>' :
          '<div class="field"><label>Password MUJA PRIME<input name="password" type="password" required autocomplete="current-password" maxlength="128" placeholder="Password MUJA PRIME"></label></div>')+
        '<button type="submit"></button><button style="display:block;margin:12px auto;padding:8px 16px;border:0;background:transparent;color:inherit;cursor:pointer" type="button">Batal</button>';
      form.querySelector('p').textContent=register ?
        'Daftar sebagai '+result.email+'. Periksa nama dan lengkapi nomor WhatsApp Anda.' :
        'Akun '+result.email+' sudah terdaftar. Masukkan password MUJA PRIME sekali untuk menautkannya. Jangan gunakan password Google.';
      const fields=form.elements;
      if(register){
        fields.fullName.value=result.name||document.getElementById('regName')?.value||'';
        fields.phone.value=document.getElementById('regWa')?.value||'';
      }
      const submit=form.querySelector('button');
      submit.textContent=register?'Daftar dan masuk':'Tautkan dan masuk';
      submit.className=document.querySelector('#loginBtn, #loginSubmitBtn').className;
      const cancel=form.lastElementChild;
      cancel.onclick=reset;
      form.onsubmit=async event=>{
        event.preventDefault();
        submit.disabled=cancel.disabled=true;
        const payload=register ?
          {action:'member:google-register',credential,name:fields.fullName.value.trim(),whatsapp:fields.phone.value} :
          {action:'member:google-login',credential,password:fields.password.value};
        if(!register)fields.password.value='';
        await send(payload);
        submit.disabled=cancel.disabled=false;
      };
      root.insertBefore(form,message);
      (register&&fields.fullName.value?fields.phone:form.querySelector('input')).focus();
    }

    async function send(payload) {
      if(pending)return;
      const current=revision;
      pending=true;
      message.textContent='Memeriksa akun…';
      try {
        const result=await post(payload);
        if(result.ok&&result.user){location.reload();return;}
        if(current!==revision)return;
        message.textContent='';
        if(!form&&['REGISTRATION_REQUIRED','LINK_REQUIRED'].includes(result.code)){
          promptMember(result,payload.credential);
        } else {
          message.textContent=result.error||'Login Google gagal. Silakan coba lagi.';
        }
      } catch {
        message.textContent='Koneksi terganggu. Silakan coba lagi.';
      } finally {pending=false;}
    }
    return credential=>send({action:'member:google-login',credential});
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
        let login,signup;
        googleId.initialize({client_id:clientId,callback:({credential})=>{
          const start=signupRoot?.closest('.auth-form')?.classList.contains('active')?signup:login;
          start(credential);
        }});
        login=render(googleId,loginRoot,false);
        if(signupRoot)signup=render(googleId,signupRoot,true);
      };
      document.head.append(script);
    } catch { /* Manual registration and login stay available. */ }
  }, {rootMargin:'600px'});
  observer.observe(chooser || document.querySelector('#loginBtn, #loginSubmitBtn'));
  if(chooser)observer.observe(document.getElementById('chooseLogin'));
})();
