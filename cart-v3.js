(()=>{
 const items=()=>{
  try{return JSON.parse(localStorage.getItem('mujaCart')||'[]').filter(p=>typeof p?.id==='string' && /^[\w-]{1,220}$/.test(p.id)).slice(0,100)}
  catch{return []}
 };
 function updateBadge(){
  const n=items().length;
  document.querySelectorAll('#cartBadge,[data-cart-badge]').forEach(b=>{
   b.textContent=n;b.style.setProperty('display',n?'inline-flex':'none','important');
  });
 }
 function markSaved(){
  const button=document.getElementById('saveProductBtn');
  if(button && items().some(p=>p.id===button.dataset.productId)){
   button.disabled=true;button.textContent='Sudah tersimpan';
  }
 }
 function save(rows){
  localStorage.setItem('mujaCart',JSON.stringify(rows));updateUI();markSaved();
 }
 function updateUI(){
  updateBadge();
  const list=document.getElementById('cartItems');
  if(!list)return;
  const rows=items();list.textContent=rows.length?'':'Belum ada produk tersimpan';
  for(const p of rows){
   const article=document.createElement('article'),a=document.createElement('a'),btn=document.createElement('button');
   article.className='cart-item';a.className='cart-item-link';a.href='/detail-produk.html?id='+encodeURIComponent(p.id);
   a.textContent=p.name;btn.textContent='Hapus';btn.className='btn';btn.onclick=()=>save(items().filter(item=>item.id!==p.id));
   article.append(a,btn);list.append(article);
  }
 }
 window.MujaCart={updateUI,markSaved,updateBadge,add(p){save([p,...items().filter(x=>x.id!==p.id)])}};
 if(!document.getElementById('cartSidebar'))window.toggleCart=()=>location.assign('/?cart=1');
 if(new URLSearchParams(location.search).get('cart')==='1'&&document.getElementById('cartSidebar'))window.toggleCart?.();
 updateUI();
})();
