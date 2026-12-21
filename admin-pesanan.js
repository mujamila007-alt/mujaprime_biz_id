(()=>{
  const el=id=>document.getElementById(id);
  const rp=n=>'Rp'+Number(n).toLocaleString('id-ID');
  const wib=d=>d.toLocaleDateString('sv-SE',{timeZone:'Asia/Jakarta'});
  const api=async (method,data={})=>{
    const r=await fetch('/api/db',{method:'POST',headers:{'Content-Type':'application/json','X-Muja-Shop':'1'},body:JSON.stringify({action:'shop:'+method,...data})});
    const result=await r.json();
    if(!r.ok)throw Error(result.error||'Layanan tidak tersedia.');
    return result;
  };
  let current='',sound,ring;
  function stop(){clearInterval(ring);el('stopBell').hidden=true}
  function play(){
    if(sound?.state!=='running')return;
    stop();
    function tone(){
      for(const delay of [0,0.24]){
        const t=sound.currentTime+delay,osc=sound.createOscillator(),gain=sound.createGain();
        osc.frequency.value=delay?880:660;
        gain.gain.setValueAtTime(.001,t);gain.gain.linearRampToValueAtTime(.13,t+.02);
        gain.gain.exponentialRampToValueAtTime(.001,t+.22);
        osc.connect(gain).connect(sound.destination);osc.start(t);osc.stop(t+.23);
      }
    }
    el('stopBell').hidden=false;tone();ring=setInterval(tone,1600);setTimeout(stop,20000);
  }
  el('stopBell').onclick=stop;
  el('testBell').onclick=async()=>{
    sound??=new AudioContext();await sound.resume();play();setTimeout(stop,1800);
  };
  el('enablePush').onclick=async()=>{
    const status=el('pushStatus');
    try{
      if(!window.PushManager||!window.Notification||!navigator.serviceWorker)throw Error('Gunakan browser dengan dukungan notifikasi web.');
      sound??=new AudioContext();sound.resume().catch(()=>{});
      const permission=await Notification.requestPermission();
      if(permission!=='granted')throw Error('Izinkan notifikasi di pengaturan browser.');
      await navigator.serviceWorker.register('/sw.js?v=mp3');
      const reg=await navigator.serviceWorker.ready;
      const {key}=await api('key');
      if(!key)throw Error('Kunci notifikasi belum tersedia.');
      let sub=await reg.pushManager.getSubscription();
      if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      await api('subscribe',{subscription:sub.toJSON()});
      status.textContent='Notifikasi aktif pada perangkat ini. Nada berulang berjalan saat dashboard aktif.';
    }catch(e){status.textContent=e.message}
  };
  el('disablePush').onclick=async()=>{
    stop();
    try{
      const reg=await navigator.serviceWorker?.getRegistration('/');
      const sub=await reg?.pushManager.getSubscription();
      if(sub){await api('unsubscribe',{subscription:sub.toJSON()});await sub.unsubscribe()}
      el('pushStatus').textContent='Notifikasi nonaktif pada perangkat ini.';
    }catch(e){el('pushStatus').textContent=e.message}
  };
  navigator.serviceWorker?.addEventListener('message',e=>{
    if(e.data?.type!=='mp-order'||!sessionStorage.getItem('adminLoggedIn'))return;
    play();
    el('newOrder').hidden=false;
    el('newOrder').onclick=()=>{stop();el('newOrder').hidden=true;window.previewBukti(e.data.orderId)};
    if(!el('previewBuktiModal').classList.contains('active'))window.previewBukti(e.data.orderId);
  });
  window.mpReceipt=async id=>{
    current=id;
    const info=el('receiptInfo'),btn=el('reviewPayment');
    btn.hidden=true;info.textContent='';
    const receipt=await api('proof',{id});
    if(current!==id)throw Error('Pratinjau berubah.');
    if(receipt.legacy)return null;
    info.textContent=receipt.invoice+' · '+rp(receipt.amount)+' · '+receipt.method.toUpperCase()+(receipt.confirmed?' · Dana dikonfirmasi':' · Otomatis');
    btn.hidden=receipt.confirmed||!receipt.proof;
    btn.disabled=false;
    btn.onclick=async()=>{
      if(!confirm('Dana '+rp(receipt.amount)+' sudah masuk? Produk akan tampil anonim di beranda.'))return;
      btn.disabled=true;
      try{
        await api('confirm',{id});
        if(current===id){info.textContent=receipt.invoice+' · Dana dikonfirmasi';btn.hidden=true;}
        stop();loadDashboard();
      }catch(e){alert(e.message);btn.disabled=false}
    };
    return {paymentProof:receipt.proof};
  };
  window.mpOpenReceipt=()=>{
    const id=location.hash.match(/^#bukti=([a-f0-9]{64})$/)?.[1];
    if(id){history.replaceState(null,'',location.pathname);window.previewBukti(id)}
    Promise.all(['/api/health','/api/catalog-health'].map(url=>fetch(url,{cache:'no-store'}).then(r=>r.json()))).then(([h,c])=>{
      el('shopHealth').textContent=[['Firestore',h.backend&&h.code==null],['Akun D1',h.memberAuthReachable],['Gambar R2',h.r2Reachable],['Katalog',c.ok]].map(([label,ok])=>label+(ok?' ✓':' · Perlu dicek')).join('   |   ');
    }).catch(()=>el('shopHealth').textContent='Status layanan belum tersedia.');
  };
  window.mpOrders=orders=>{
    const today=wib(new Date()),month=today.slice(0,7);
    const sums=new Map(),products=new Map();
    let checked=0,amount=0;
    for(const order of orders){
      if(!['success','completed','done','selesai','berhasil'].includes(String(order.status||'').toLowerCase()))continue;
      const raw=order.createdAt;
      const date=new Date(raw?.iso||raw?.seconds*1000||raw);
      if(!Number.isFinite(date.getTime()))continue;
      const day=wib(date),value=Number(order.price||order.total||0);
      sums.set(day,(sums.get(day)||0)+value);
      if(day.startsWith(month)){
        amount+=value;
        if(order.verification==='confirmed')checked+=value;
        const product=order.productName||'Produk';
        products.set(product,(products.get(product)||0)+1);
      }
    }
    const chart=el('weeklySales');
    chart.replaceChildren();
    const days=Array.from({length:7},(_,i)=>wib(new Date(Date.now()-(6-i)*86400000)));
    const max=Math.max(1,...days.map(d=>sums.get(d)||0));
    for(const d of days){
      const row=document.createElement('div'),bar=document.createElement('meter'),v=sums.get(d)||0;
      bar.max=max;bar.value=v;bar.setAttribute('aria-label',d);
      row.append(d.slice(5).split('-').reverse().join('/'),bar,rp(v));chart.append(row);
    }
    const top=[...products].sort((a,b)=>b[1]-a[1])[0];
    el('monthSales').textContent='Bulan ini '+rp(amount)+' · Dana dikonfirmasi admin '+rp(checked)+(top?' · Terlaris '+top[0]+' ('+top[1]+')':'');
  };
})();
