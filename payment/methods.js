// The checkout and product detail share one native, keyboard-accessible method picker.
window.MujaMethods = (() => {
  const methods = {
    gopay: ['GoPay','Dompet digital','M4 7h15a2 2 0 0 1 2 2v10H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12v3m4 5h-5v3h5'],
    dana: ['DANA','Dompet digital','M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M7 11c4-3 6 3 10 0m-10 3c4-3 6 3 10 0'],
    bsi: ['Bank BSI','Transfer bank','M3 9h18L12 3 3 9Zm3 3v5m6-5v5m6-5v5M3 20h18'],
    qris: ['QRIS','Pindai kode QR','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h2v2h-2zm7 0v3m-7 4h3m4-1v1']
  };
  // Match fixed QRIS packages in payment-config.js, including prices already adjusted.
  const amounts = {3000:3420,6000:6421,10000:10452,12000:12420,15000:15942,20000:20842,26000:26415,37000:37512,39000:39845,50000:50642};
  const total = (method,price) => Number(method==='qris' && amounts[price] || price);
  const rupiah = value => 'Rp'+Number(value).toLocaleString('id-ID');
  const icon = key => '<span class="mp-symbol mp-'+key+'"><svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+methods[key][2]+'"/></svg></span>';
  const dialog=document.createElement('dialog');
  dialog.id='paymentOverlay';
  dialog.setAttribute('aria-labelledby','choosePayment');
  dialog.innerHTML=`
    <form class="mp-sheet">
      <header>
        <div><h2 id="choosePayment">Pilih metode pembayaran</h2><p id="paymentProductName"></p></div>
        <button id="mpClose" type="button" aria-label="Tutup pilihan pembayaran"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M6 6l12 12M6 18 18 6"/></svg></button>
      </header>
      <fieldset id="paymentMethods" aria-label="Metode pembayaran">`+
      Object.entries(methods).map(([key,[name,desc]])=>
        '<label class="mp-method" data-method="'+key+'">'+icon(key)+'<span><b>'+name+'</b><small>'+desc+'</small></span><input type="radio" name="method" value="'+key+'"></label>'
      ).join('')+`</fieldset>
      <footer>
        <div class="mp-cost" id="mpBase"><span>Harga produk</span><span id="paymentSubtotal"></span></div>
        <div class="mp-cost" id="mpDiff"><span>Penyesuaian QRIS</span><span id="paymentFee"></span></div>
        <div class="mp-cost mp-total" aria-live="polite"><span>Total bayar</span><strong id="paymentTotal"></strong></div>
        <p id="mpError" role="alert"></p>
        <button type="submit" id="payBtn" class="mp-primary"><span>Lanjut ke pembayaran</span><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="M4 12h16m-6-6 6 6-6 6"/></svg></button>
      </footer>
    </form>`;
  document.body.append(dialog);
  const form=dialog.querySelector('form'), pay=form.querySelector('#payBtn'), close=form.querySelector('#mpClose');
  const byId=id=>dialog.querySelector('#'+id);
  let price,submit,busy=false,caption;
  const update=()=>{
    const amount=total(form.elements.method.value,price);
    byId('paymentSubtotal').textContent=rupiah(price);
    byId('paymentTotal').textContent=rupiah(amount);
    byId('mpBase').hidden=byId('mpDiff').hidden=amount===price;
    byId('paymentFee').textContent='+'+rupiah(amount-price);
    byId('mpError').textContent='';
  };
  form.onchange=update;
  close.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(!busy&&e.target===dialog)dialog.close()};
  dialog.oncancel=e=>{if(busy)e.preventDefault()};
  function pending(value){
    busy=pay.disabled=close.disabled=byId('paymentMethods').disabled=value;
    pay.querySelector('span').textContent=value?'Memproses…':caption;
  }
  form.onsubmit=async e=>{
    e.preventDefault();
    if(busy)return;
    const key=form.elements.method.value;
    pending(true);
    try{
      await submit(key);
      dialog.close();
    }catch(err){byId('mpError').textContent=err.message||'Coba lagi sebentar.'}
    finally{pending(false)}
  };
  function open(product,method,action,label='Lanjut ke pembayaran',allowed=Object.keys(methods)){
    if(busy||dialog.open)return;
    for(const option of dialog.querySelectorAll('[data-method]')){
      const disabled=!allowed.includes(option.dataset.method);
      option.querySelector('input').disabled=disabled;
      option.style.display=disabled?'none':'';
    }
    if(!allowed.includes(method))method=allowed[0];
    price=Number(product.price);
    submit=action;
    caption=label;
    pending(false);
    byId('paymentProductName').textContent=product.name;
    form.elements.method.value=Object.hasOwn(methods,method)?method:'gopay';
    update();
    dialog.showModal();
    form.querySelector(':checked').focus({preventScroll:true});
  }
  return {open,methods,icon,total,rupiah};
})();
