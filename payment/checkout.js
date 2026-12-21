async function receiptURL(productName) {
    const duration = getDurationFromName(productName);
    const type = getProductType(productName);
    
    // ✅ DEFAULT: status-aktif
    let targetPage = 'status-aktif';
    
    // ✅ Cek dari data produk yang sudah diambil
    if (paymentData.redirectPage) {
        targetPage = paymentData.redirectPage;
    }
    
    return '/' + targetPage +
        '/?product=' + encodeURIComponent(productName) +
        '&price=' + paymentData.price +
        '&duration=' + duration +
        '&method=' + paymentData.method +
        '&type=' + type +
        '&poin=' + encodeURIComponent(paymentData.poin || 0);
}

async function submitOrder() {
    if (isTimeUp) {
        showToast('❌ Waktu pembayaran telah habis!', 'error');
        return;
    }
    if (!uploadedImageBase64) {
        showToast('⚠️ Silakan upload bukti pembayaran terlebih dahulu!', 'error');
        return;
    }

    const btn = document.getElementById('verifyBtn');
    if (btn.dataset.submitting === '1') return;
    btn.dataset.submitting = '1';
    btn.disabled = true;
    btn.classList.add('loading');
    btn.innerHTML = '<span class="loading-spinner"></span> Menyimpan pembayaran...';

    try {
        const checkoutId=sessionStorage.getItem('payment_checkout_id')||crypto.randomUUID();
        sessionStorage.setItem('payment_checkout_id',checkoutId);
        const response=await fetch('/api/db',{method:'POST',credentials:'same-origin',
          headers:{'Content-Type':'application/json','X-Muja-Shop':'1'},
          body:JSON.stringify({action:'shop:checkout',checkoutId,productId:paymentData.productId,
            price:paymentData.price,method:paymentData.method,proof:uploadedImageBase64})});
        const result=await response.json();
        if(!response.ok||!result.token)throw new Error(result.error||'Coba lagi tanpa melakukan transfer ulang.');
        const accessToken=result.token;
        sessionStorage.setItem('last_invoice',result.invoice);
        paymentData.redirectPage=['status-aktif','status-whatsapp','status-whatsapp-admin2'].includes(paymentData.redirectPage)?paymentData.redirectPage:'status-aktif';
        clearInterval(countdownInterval);
        showToast('Pesanan '+result.invoice+' tersimpan.', 'success');
        const redirectUrl = await receiptURL(paymentData.productName) + '&token=' + encodeURIComponent(accessToken);
        setTimeout(function() { window.location.href = redirectUrl; }, 900);
    } catch(e) {
        console.error('Payment error:', e);
        let msg = e && e.message ? e.message : 'Terjadi kesalahan saat menyimpan pembayaran.';
        if (e && e.status === 413) msg = 'Foto bukti pembayaran terlalu besar. Pilih foto yang lebih kecil.';
        if (e && e.code === 'REQUEST_TIMEOUT') msg = 'Server pembayaran sedang lambat. Coba tekan verifikasi lagi.';
        showToast('❌ ' + msg, 'error');
        btn.disabled = false;
        btn.classList.remove('loading');
        btn.innerHTML = 'Kirim bukti pembayaran';
        btn.dataset.submitting = '0';
    }
}

document.getElementById('verifyBtn').onclick=submitOrder;
