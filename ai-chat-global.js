// ai-chat-global.js - tampilkan Chat AI Muja Prime di semua halaman situs
(function(){
  'use strict';
  if (window.MujaAIChatLoaded) return;
  window.MujaAIChatLoaded = true;

  function loadConfig(){
    if (window.AI_WEB_CONFIG) return;
    var s=document.createElement('script');
    s.src='/ai-web-config.js?v=20261220-admin2-contact-v1';
    s.async=false;
    document.head.appendChild(s);
  }
  function injectStyle(){
    if(document.getElementById('muja-ai-chat-style')) return;
    var st=document.createElement('style');
    st.id='muja-ai-chat-style';
    st.textContent=''+
'.ai-chat-widget{position:fixed;bottom:80px;right:16px;z-index:9998}'+
'.ai-chat-btn{width:52px;height:52px;border-radius:50%;background:linear-gradient(135deg,var(--ember-500,#ff6b2b),var(--gold-500,#f5c842));border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 18px rgba(var(--muja-rgb-primary,255,107,43),.35);transition:transform .2s}'+
'.ai-chat-btn:hover{transform:scale(1.08)}.ai-chat-btn svg{width:24px;height:24px;fill:white}'+
'.ai-chat-nav-item{background:none;border:0;color:var(--text-primary,var(--text-100,#f0f0f8));font-family:inherit;cursor:pointer;min-width:0}'+
'.ai-chat-nav-item svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}'+
'.ai-chat-nav-item:focus-visible{outline:2px solid var(--ember-400,#ff8a54);outline-offset:2px}'+
'.ai-chat-popup{display:none;position:fixed;bottom:calc(72px + env(safe-area-inset-bottom,0px));left:50%;right:auto;transform:translateX(-50%);width:min(360px,calc(100vw - 24px));height:460px;max-height:calc(100vh - 140px);background:var(--surface-1,var(--bg-card,#16161f));border:1px solid var(--border-subtle,var(--border-1,rgba(255,255,255,.08)));border-radius:18px;box-shadow:0 8px 32px rgba(0,0,0,.42);z-index:9999;overflow:hidden;flex-direction:column}'+
'.ai-chat-popup.fallback{bottom:calc(144px + env(safe-area-inset-bottom,0px))}'+
'.ai-chat-popup.open{display:flex}.ai-chat-header{background:linear-gradient(135deg,var(--ember-500,#ff6b2b),var(--gold-500,#f5c842));padding:12px 14px;display:flex;align-items:center;justify-content:space-between;color:#fff;flex-shrink:0}.ai-chat-header h3{font-size:13px;font-weight:800;margin:0;display:flex;align-items:center;gap:6px}.ai-chat-close{background:rgba(0,0,0,.2);border:none;color:#fff;width:26px;height:26px;border-radius:50%;cursor:pointer;font-size:14px;display:flex;align-items:center;justify-content:center}'+
'.ai-chat-body{flex:1;overflow-y:auto;padding:12px;display:flex;flex-direction:column;gap:8px;background:var(--surface-2,var(--bg-card2,#1e1e2b))}.ai-msg{max-width:88%;padding:10px 12px;border-radius:14px;font-size:12px;line-height:1.5;word-break:break-word;animation:aiIn .25s ease}.ai-msg.user{background:linear-gradient(135deg,var(--ember-500,#ff6b2b),var(--ember-600,#e55520));color:#fff;align-self:flex-end;border-bottom-right-radius:4px}.ai-msg.bot{background:var(--surface-3,var(--bg-card3,#252535));color:var(--text-primary,var(--text-100,#f0f0f8));align-self:flex-start;border-bottom-left-radius:4px}.ai-msg.bot-buttons{background:transparent;padding:4px 0;display:flex;flex-wrap:wrap;gap:6px}.ai-quick-btn{display:inline-flex;align-items:center;gap:5px;padding:8px 14px;border-radius:20px;border:none;cursor:pointer;font-size:11px;font-weight:700;text-decoration:none;transition:all .2s;white-space:nowrap}.ai-quick-btn.yt{background:#ff0000;color:white}.ai-quick-btn.wa{background:#25D366;color:white}.ai-quick-btn:hover{transform:scale(1.03)}.ai-quick-btn svg{width:13px;height:13px;fill:currentColor}.ai-typing{display:none;align-self:flex-start;padding:8px 12px;background:var(--surface-3,var(--bg-card3,#252535));border-radius:14px;font-size:11px;color:var(--text-muted,var(--text-400,#9898b8))}.ai-typing.show{display:block}.ai-input-wrap{display:flex;gap:6px;padding:8px 10px;background:var(--surface-1,var(--bg-card,#16161f));border-top:1px solid var(--border-subtle,var(--border-1,rgba(255,255,255,.06)));flex-shrink:0}.ai-input{flex:1;padding:8px 12px;background:var(--surface-3,var(--bg-card3,#252535));border:1px solid var(--border-medium,var(--border-2,rgba(255,255,255,.1)));border-radius:20px;color:var(--text-primary,var(--text-100,#f0f0f8));font-size:12px;outline:none}.ai-input:focus{border-color:var(--ember-500,#ff6b2b)}.ai-send{width:34px;height:34px;border-radius:50%;background:linear-gradient(135deg,var(--ember-500,#ff6b2b),var(--ember-600,#e55520));border:none;cursor:pointer;display:flex;align-items:center;justify-content:center;flex-shrink:0;transition:transform .15s}.ai-send:hover{transform:scale(1.05)}.ai-send svg{width:14px;height:14px;fill:white}@keyframes aiIn{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}';
    document.head.appendChild(st);
  }
  function injectDom(){
    var menu=document.querySelector('.mobile-nav-menu');
    var floatingWidgets=document.querySelectorAll('.ai-chat-widget');

    if(menu){
      for(var i=0;i<floatingWidgets.length;i++) floatingWidgets[i].remove();

      if(!$('aiChatNavTrigger')&&$('themeToggleMobile')){
        const button=document.createElement('button');
        button.type='button';button.className='mobile-nav-item';button.id='aiChatNavTrigger';
        button.textContent='Bantuan';$('themeToggleMobile').replaceWith(button);
      }
      const help=document.createElement('dialog');
      help.id='mpHelp';
      help.setAttribute('aria-labelledby','mpHelpHeading');
      help.innerHTML='<form method="dialog"><button aria-label="Tutup">×</button></form><h2 id="mpHelpHeading">Bantuan</h2><button id="mpTalk">Chat AI</button><a href="https://wa.me/6285380176170">WhatsApp Admin 1</a><a href="https://wa.me/6285148247382">WhatsApp Admin 2</a><a href="/kontak/">Kontak lainnya</a>';
      document.body.append(help);
      if(!document.querySelector('[data-help]')){
        const header=document.querySelector('.header-wrapper');
        if(header)header.insertAdjacentHTML('beforeend','<a href="/kontak/" data-help class="mp-desktop">Bantuan</a>');
      }
      for(const btn of document.querySelectorAll('[data-help],#aiChatNavTrigger')){
        btn.onclick=e=>{
          e.preventDefault();
          if($('sidebar-toggle'))$('sidebar-toggle').checked=false;
          if(chatOpen)window.toggleChat();
          help.showModal();
        };
      }
      $('mpTalk').onclick=()=>{help.close();window.toggleChat()};
      help.onclick=e=>{if(e.target===help)help.close()};
    }else{
      var fallbackWidget=document.querySelector('.ai-chat-widget');
      if(!fallbackWidget){
        fallbackWidget=document.createElement('div');
        fallbackWidget.className='ai-chat-widget';
        fallbackWidget.innerHTML='<button type="button" class="ai-chat-btn" onclick="toggleChat()" title="Chat AI Muja Prime" aria-label="Buka Chat AI Muja Prime"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 2H4c-1.1 0-2 .9-2 2v18l4-4h14c1.1 0 2-.9 2-2V4c0-1.1-.9-2-2-2z"/></svg></button>';
        document.body.appendChild(fallbackWidget);
      }
      for(var j=1;j<floatingWidgets.length;j++) floatingWidgets[j].remove();
    }

    var popup=$('aiPopup');
    if(!popup){
      popup=document.createElement('div');
      popup.className='ai-chat-popup';
      popup.id='aiPopup';
      popup.setAttribute('role','dialog');
      popup.setAttribute('aria-label','Chat AI Muja Prime');
      popup.setAttribute('aria-hidden','true');
      popup.innerHTML='<div class="ai-chat-header"><h3>AI Muja Prime</h3><button type="button" class="ai-chat-close" onclick="toggleChat()" aria-label="Tutup chat">✕</button></div><div class="ai-chat-body" id="aiBody"><div class="ai-msg bot">Halo! Saya AI Muja Prime. Ada yang bisa dibantu?</div></div><div class="ai-typing" id="aiTyping">AI mengetik...</div><div class="ai-input-wrap"><input class="ai-input" id="aiInput" aria-label="Pesan untuk AI Muja Prime" placeholder="Tanya sesuatu..." onkeydown="if(event.key===\'Enter\')sendChat()"><button type="button" class="ai-send" onclick="sendChat()" aria-label="Kirim pesan"><svg viewBox="0 0 24 24"><path d="M2.01 21L23 12 2.01 3 2 10l15 2-15 2z"/></svg></button></div>';
      document.body.appendChild(popup);
    }else{
      popup.setAttribute('role','dialog');
      popup.setAttribute('aria-label','Chat AI Muja Prime');
      popup.setAttribute('aria-hidden','true');
    }
    popup.classList.toggle('fallback',!menu);
  }
  var chatOpen=false, chatHistory=[], aiSending=false;
  var TRIGGER_KEYWORDS={
    youtube:['youtube','canva gratis','gratis','tutorial','video','channel','yt'],
    admin:['admin','hubungi','wa','whatsapp','kontak','bantuan','cs','customer service','komplain','masalah','error','gagal','tidak bisa','butuh bantuan','bantu dong','poin tidak bertambah','poin kurang','poin belum masuk','poin hilang','poin ga nambah','poin kok ga masuk','poin tidak ada','gak dapet poin','belum dapet poin','poin gak masuk','poin belum ditambahkan']
  };
  function $(id){return document.getElementById(id)}
  function addMsg(text,type){var body=$('aiBody'); if(!body) return; var div=document.createElement('div'); div.className='ai-msg '+type; div.textContent=text; body.appendChild(div); body.scrollTop=body.scrollHeight;}
  function detectKeywords(text){var lower=(text||'').toLowerCase(), result={youtube:false,admin:false}; TRIGGER_KEYWORDS.youtube.some(function(k){return lower.indexOf(k)>-1 ? (result.youtube=true) : false}); TRIGGER_KEYWORDS.admin.some(function(k){return lower.indexOf(k)>-1 ? (result.admin=true) : false}); return result;}
  function addButtons(keywords){
    var body=$('aiBody');
    if(!body) return;
    var btnDiv=document.createElement('div');
    btnDiv.className='ai-msg bot-buttons';
    if(keywords.youtube){
      var yt=document.createElement('a');
      yt.className='ai-quick-btn yt'; yt.href='https://www.youtube.com/@Mujahiid007';
      yt.target='_blank'; yt.rel='noopener noreferrer'; yt.textContent='YouTube'; btnDiv.appendChild(yt);
    }
    if(keywords.admin){
      var admin1=document.createElement('a');
      admin1.className='ai-quick-btn wa'; admin1.href='https://wa.me/6285380176170';
      admin1.target='_blank'; admin1.rel='noopener noreferrer'; admin1.textContent='Admin 1'; btnDiv.appendChild(admin1);
      var admin2=document.createElement('a');
      admin2.className='ai-quick-btn wa'; admin2.href='https://wa.me/6285148247382';
      admin2.target='_blank'; admin2.rel='noopener noreferrer'; admin2.textContent='Admin 2'; btnDiv.appendChild(admin2);
    }
    if(!btnDiv.childNodes.length) return;
    body.appendChild(btnDiv); body.scrollTop=body.scrollHeight;
  }


  // ========== SIMPAN RIWAYAT CHAT AI KE FIRESTORE ==========
  window.toggleChat=function(){
    chatOpen=!chatOpen;
    var p=$('aiPopup'), trigger=$('aiChatNavTrigger');
    if(p){
      p.classList.toggle('open',chatOpen);
      p.setAttribute('aria-hidden',String(!chatOpen));
    }
    if(trigger){
      trigger.classList.toggle('active',chatOpen);
      trigger.setAttribute('aria-expanded',String(chatOpen));
    }
    if(chatOpen && $('aiInput')) $('aiInput').focus();
  };
  window.sendChat=async function(){
    var input=$('aiInput');
    if(!input || aiSending) return;
    var msg=input.value.trim();
    if(!msg) return;

    aiSending=true;
    var sendBtn=document.querySelector('.ai-send');
    if(sendBtn){sendBtn.disabled=true;sendBtn.style.opacity='.6';sendBtn.style.cursor='wait';}
    input.disabled=true;

    addMsg(msg,'user');

    input.value='';
    chatHistory.push({role:'user',content:msg});
    if(chatHistory.length>10) chatHistory=chatHistory.slice(-10);

    var keywords=detectKeywords(msg);
    var typing=$('aiTyping');
    if(typing) typing.classList.add('show');

    try{
      var response=await fetch('/api/ai',{
        method:'POST',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({
          system:(window.AI_WEB_CONFIG && window.AI_WEB_CONFIG.pengetahuan)||'Kamu AI MujaPrime. Jawab singkat dan membantu.',
          messages:chatHistory.slice(-4)
        })
      });

      var data=await response.json().catch(function(){return {};});

      if(!response.ok){
        var err=new Error((data && data.message) || ('HTTP '+response.status));
        err.status=response.status;
        err.code=data && data.error;
        err.retryAfter=(data && data.retryAfter)||0;
        throw err;
      }

      var reply=data.reply||'Maaf kak, saya belum bisa menjawab pertanyaan itu.';
      addMsg(reply,'bot');

      chatHistory.push({role:'assistant',content:reply});
      if(chatHistory.length>10) chatHistory=chatHistory.slice(-10);

      if(keywords.youtube||keywords.admin){
        setTimeout(function(){addButtons(keywords)},300);
      }
    }catch(e){
      var fallback;
      if(e && (e.status===429 || e.code==='RATE_LIMIT')){
        var wait=Math.max(5,Number(e.retryAfter)||15);
        fallback='AI sedang sibuk karena batas penggunaan sementara. Tunggu sekitar '+wait+' detik lalu kirim lagi ya kak.';
      }else if(e && (e.status===401 || e.status===403 || e.code==='AI_AUTH_ERROR')){
        fallback='Layanan AI sedang perlu dicek admin. Silakan coba lagi nanti atau hubungi Admin WA.';
      }else if(e && (e.status===503 || e.code==='AI_NOT_CONFIGURED')){
        fallback='Layanan AI belum aktif dengan benar. Silakan hubungi Admin WA.';
      }else if(e && (e.status===504 || e.code==='AI_TIMEOUT')){
        fallback='Respons AI sedang lambat. Silakan coba kirim lagi beberapa saat ya kak.';
      }else{
        fallback='AI sedang mengalami gangguan koneksi. Silakan coba lagi beberapa saat.';
      }
      addMsg(fallback,'bot');

      if(keywords.youtube||keywords.admin) addButtons(keywords);
    }finally{
      if(typing) typing.classList.remove('show');
      aiSending=false;
      input.disabled=false;
      if(sendBtn){sendBtn.disabled=false;sendBtn.style.opacity='';sendBtn.style.cursor='';}
      input.focus();
    }
  };

  function init(){loadConfig(); injectStyle(); injectDom();}
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded',init); else init();
})();
