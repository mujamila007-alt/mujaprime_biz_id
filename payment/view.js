(() => {
  const el=id=>document.getElementById(id);
  const {methods,rupiah,total}=MujaMethods;
  const configuredDetail=window.renderPaymentDetail;
  const button=el('verifyBtn');
  let available=[];
  let valid=false,reading=false,tipTimer;
  function message(text){
    el('statusMessage').textContent=text;
    clearTimeout(tipTimer);
    tipTimer=setTimeout(()=>el('statusMessage').textContent='',2800);
  }
  function copyWith(btn,target){
    el(btn).onclick=async()=>{
      try{
        await navigator.clipboard.writeText(el(target).textContent.replace(/\D/g,''));
        message(btn==='copyTotal'?'Nominal disalin':'Nomor tujuan disalin');
      }catch{
        const range=document.createRange();
        range.selectNodeContents(el(target));
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        message('Pilih Salin pada perangkat Anda.');
      }
    };
  }
  copyWith('copyTotal','totalAmount');
  copyWith('copyTarget','targetNumber');
  el('getHelp').onclick=()=>el('support').showModal();
  el('talk').onclick=()=>{el('support').close();window.toggleChat()};
  function updateControls(){
    const locked=isTimeUp||button.dataset.submitting==='1';
    el('changeMethod').disabled=locked||reading||!!uploadedImageBase64;
    el('paymentProof').disabled=locked||reading||!valid;
    el('removeProof').disabled=button.dataset.submitting==='1';
    button.disabled=locked||reading||!valid||!uploadedImageBase64;
  }
  function showDetail(){
    const {method,price,productName}=paymentData;
    const qr=method==='qris';
    valid=false;
    el('qrBlock').hidden=el('transferBlock').hidden=true;
    el('methodAlert').textContent='';
    el('mpReward').hidden=!Number(paymentData.reward);el('poinReward').textContent=paymentData.reward;
    el('payTitle').textContent=qr?'Bayar dengan QRIS':'Transfer ke '+(methods[method]?.[0]||'rekening');
    const amount=total(method,price);
    el('totalAmount').textContent=rupiah(amount);
    el('basePrice').textContent=rupiah(price);
    el('qrDelta').textContent='+'+rupiah(amount-price);
    el('adjustment').hidden=false;
    const source=el('paymentDetail');
    try{
      if(amount!==paymentData.amount||!Object.hasOwn(methods,method))throw Error();
      // Reuse the configured destination and exact original QR matrix. Never interpolate a product name as HTML.
      paymentData.productName='';
      configuredDetail();
      const logo=source.querySelector('img');
      if(logo)el('payTitle').prepend(logo);
      const value=source.querySelector('div')?.textContent.trim();
      if(qr){
        const svg=source.querySelector('svg.qris-image');
        if(!svg||Number(value?.replace(/\D/g,''))!==amount)throw Error();
        svg.removeAttribute('style');
        el('qrCode').replaceChildren(svg);
        el('qrHint').textContent=source.textContent.includes('QRIS BEBAS')
          ?'Pindai kode dan masukkan nominal sesuai total bayar.'
          :'Pindai kode dan cocokkan nominal dengan total bayar.';
        el('qrBlock').hidden=false;
      }else{
        const name=source.querySelector('strong')?.textContent.trim();
        if(!name||!value||!/^[-0-9 ]+$/.test(value))throw Error();
        el('targetLabel').textContent=method==='bsi'?'Nomor rekening':'Nomor '+methods[method][0];
        el('targetNumber').textContent=value;
        el('recipient').textContent='Penerima · '+name;
        el('transferBlock').hidden=false;
      }
      valid=true;
    }catch{
      el('methodAlert').textContent='Tujuan pembayaran tidak tersedia. Pilih metode lain atau hubungi admin.';
    }finally{
      paymentData.productName=productName;
      source.replaceChildren();
      updateControls();
    }
  }
  window.renderPaymentDetail=showDetail;
  el('changeMethod').onclick=()=>{
    if(uploadedImageBase64||reading||isTimeUp)return;
    MujaMethods.open({name:paymentData.productName,price:paymentData.price},paymentData.method,async key=>{
      if(isTimeUp)throw Error('Waktu pembayaran habis.');
      const updated=await muja('method',{id:paymentData.id,method:key});if(isTimeUp||updated.state!=='waiting')throw Error('Periksa status pesanan di Akun Saya.');
      paymentData.amount=updated.amount;
      paymentData.method=key;
      showDetail();
    },'Gunakan metode ini',available);
  };
  el('saveQR').onclick=async()=>{
    const svg=el('qrCode').querySelector('svg');
    if(!svg)return;
    const size=svg.viewBox.baseVal.width*12;
    const clone=svg.cloneNode(true);
    clone.setAttribute('width',size);clone.setAttribute('height',size);
    const url=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(clone)],{type:'image/svg+xml'}));
    try{
      const image=new Image();
      image.src=url;await image.decode();
      const canvas=document.createElement('canvas');
      canvas.width=canvas.height=size;
      canvas.getContext('2d').drawImage(image,0,0);
      const link=document.createElement('a');
      link.href=canvas.toDataURL('image/png');link.download='MUJA-PRIME-QRIS.png';link.click();
    }catch{message('Unduhan gagal. Gunakan kode QR di halaman ini.')}
    finally{URL.revokeObjectURL(url)}
  };
  async function attach(file){
    if(!file||reading||isTimeUp||!valid||uploadedImageBase64||button.dataset.submitting==='1')return;
    const warning=el('warningText');
    warning.textContent='';
    if(!/^image\/(?:png|jpe?g|webp)$/i.test(file.type)){warning.textContent='Pilih foto JPG, PNG, atau WebP.';return}
    if(file.size>2*1024*1024){warning.textContent='Ukuran foto melebihi 2 MB. Pilih foto yang lebih kecil.';return}
    reading=true;
    updateControls();
    const url=URL.createObjectURL(file);
    try{
      const img=new Image();
      img.src=url;await img.decode();
      const scale=Math.min(1,700/Math.max(img.naturalWidth,img.naturalHeight));
      const canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(img.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(img.naturalHeight*scale));
      const ctx=canvas.getContext('2d');
      ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(img,0,0,canvas.width,canvas.height);
      const data=canvas.toDataURL('image/jpeg',0.68);
      if(data.length>950000||!data.startsWith('data:image/jpeg;base64,'))throw Error();
      if(isTimeUp)return;
      uploadedImageBase64=data;
      el('previewImg').src=data;
      el('uploadLabel').hidden=true;
      el('previewContainer').hidden=false;
    }catch{warning.textContent='Foto tidak dapat dibaca. Pilih gambar lain.'}
    finally{URL.revokeObjectURL(url);reading=false;updateControls()}
  }
  el('paymentProof').onchange=e=>{attach(e.target.files[0]);e.target.value=''};
  el('uploadLabel').ondragover=e=>{e.preventDefault()};
  el('uploadLabel').ondrop=e=>{e.preventDefault();attach(e.dataTransfer.files[0])};
  el('removeProof').onclick=()=>{
    uploadedImageBase64=null;
    el('previewImg').removeAttribute('src');el('largeProof').removeAttribute('src');
    el('previewContainer').hidden=true;el('uploadLabel').hidden=false;
    if(!isTimeUp)el('warningText').textContent='';
    updateControls();el('paymentProof').focus();
  };
  el('viewLarge').onclick=el('viewProof').onclick=()=>{
    el('largeProof').src=uploadedImageBase64;
    el('proofPreview').showModal();
  };
  new MutationObserver(()=>{
    if(!isTimeUp)return;
    el('warningText').textContent='Waktu habis. Jika sudah transfer, jangan bayar ulang. Hubungi admin melalui Bantuan.';
    updateControls();
  }).observe(el('countdownTimer'),{childList:true});

  async function start(){
    const id=new URLSearchParams(location.search).get('id');
    if(!id)throw Error('Pesanan tidak ditemukan.');
    const requestedAt=performance.now();
    const o=await muja('order',{id});
    // An old payment tab must never clear a later checkout's retry key.
    const slot='mp32:'+o.member+':'+o.product;
    const clearPending=()=>{
      if(o.request&&JSON.parse(localStorage.getItem(slot)||'null')?.key===o.request)localStorage.removeItem(slot);
    };
    try{if(navigator.locks)await navigator.locks.request(slot,clearPending);else clearPending()}catch{}
    if(o.state!=='waiting'){location.replace('/akun-saya/');return}
    const deadline=requestedAt+o.expires-o.serverTime;
    available=(await muja('methods')).methods;
    if(o.state==='waiting'&&!available.includes(o.method))throw Error('Metode nonaktif. Jika sudah membayar, hubungi admin.');
    paymentData={...o,productName:o.title};
    el('paymentContainer').hidden=false;
    el('productName').textContent=o.title;
    function tick(){
      const left=Math.max(0,Math.ceil((deadline-performance.now())/1000));
      isTimeUp=!left;
      el('countdownTimer').textContent=Math.floor(left/60)+':'+String(left%60).padStart(2,'0');
      if(isTimeUp){
        clearInterval(countdownInterval);
        el('qrBlock').hidden=el('transferBlock').hidden=true;
        el('copyTarget').disabled=el('copyTotal').disabled=true;
        el('paymentOverlay')?.close();
        updateControls();
      }
    }
    countdownInterval=setInterval(tick,1000);tick();if(!isTimeUp)showDetail();
    button.onclick=async()=>{
      if(button.disabled)return;
      button.dataset.submitting='1';updateControls();
      try{
        await muja('proof',{id,method:paymentData.method,amount:paymentData.amount,photo:uploadedImageBase64});
        location.replace('/akun-saya/');
      }catch(e){
        // A lost response may follow a successful insert. Read back before allowing a retry.
        const current=await muja('order',{id}).catch(()=>null);
        if(current&&current.state!=='waiting'){location.replace('/akun-saya/');return}
        el('warningText').textContent=e.message+' Periksa Akun Saya sebelum mencoba lagi. Jangan transfer ulang.';
        button.dataset.submitting='0';updateControls();
      }
    };
  }
  start().catch(e=>{el('emptyPayment').hidden=false;el('statusMessage').textContent=e.message});
})();
