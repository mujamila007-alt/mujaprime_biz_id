

// ========== VARIABEL GLOBAL ==========
let paymentData = {};
let countdownInterval;
let timeLeft = 900;
let isTimeUp = false;
let uploadedImageBase64 = null;

// ========== FUNGSI-FUNGSI ==========
function formatRupiah(angka) {
    return 'Rp' + new Intl.NumberFormat('id-ID').format(angka || 0);
}

function showToast(msg, type) {
    const toast = document.createElement('div');
    toast.className = 'toast-notif';
    toast.textContent = msg;
    if (type === 'success') toast.style.borderLeft = '3px solid #00e5b4';
    if (type === 'error') toast.style.borderLeft = '3px solid #ef4444';
    document.body.appendChild(toast);
    setTimeout(() => toast.remove(), 3000);
}

function renderPaymentDetail() {
    const container = document.getElementById('paymentDetail');
    const method = paymentData.method;
    const productName = paymentData.productName;
    
    let html = '';
    
    const paymentImages = {
        'gopay': 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjF9CKPPKvCqtiM8xIUWh0INNeLn8FJrLK5ow3mFxMFLXcMJpCQzX8o1ki2uyd00ygUBXTwWZi6DDbicr708CJHaVACwDBhuc6mfktzjytkv8QWzbW9X0zz2aKJgbh50QptYAA1Cxa72yhuVOzilVL0kdV86VuE3S3q2PsyUB_MNc5ySN6fn-5Y46NIR-g/s500/Desain%20tanpa%20judul%20%281%29.png',
        'dana': 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEiqiQ42Was703xRUW38qRGy4iyOPAvMBee4hWn9XwMF1OQRuPwFVFLt8d4Dkt7uhWBC_TUzOSj1sQLAiJhqiDvsHTZDQpYE2EGMvC5vilfhiALgGR5tryOlZFh2mEvrvly0lrUKTkTslNkNGXJOpThoycYcP-E3ZDXLIXcZTptu2D1P1xs6N9tuc5CeB_c/s500/Desain%20tanpa%20judul%20%282%29.png',
        'bsi': 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEjxR0X9DFugEYMsVIw5XaV2sAHy9-6D2TUtQ3a5nKp46f1j5ClxqFC7UDCNJTzp0wiNkVS7oAW9x5uTl0BKglLw7C1dBXSdlrSnASt8rDo2BJFi2OctelPgt2eCSSq3ix8r2NY5N9VH2RCc5pU8EybkjKP1nb7ROX5x24R0Ct01xH9u3ksk13e_P-qghRw/s500/Desain%20tanpa%20judul%20%283%29.png',
        'qris': 'https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhDhVzZma3F9eNcWWQjdV0gFI-MRhKgM2J0tySxA9XK1Pp4O3g3frGR4KmB26f3_FVCy7WMTlQeDR_8939eIX-azjwklCFyfntx5BobMfHujVfT6UWm-RbbwdRLgknOixtO8_-jAffipbdZi8YXjILeO8bGGsQcPwmHv986ckbbc-U0edmA3-E61Tbl41c/s500/Desain%20tanpa%20judul%20%284%29.png'
    };
    
    // ✅ Style untuk payment-number (TIMPA liquid-glass)
    const numberStyle = 'style="font-size:28px;font-weight:800;color:#ffffff !important;letter-spacing:2px;margin:10px 0;text-shadow:0 0 10px rgb(0 0 0 / 40%);background:linear-gradient(135deg, #ffffff, #ffffff);-webkit-background-clip:text;-webkit-text-fill-color:transparent;background-clip:text;"';
    
    if (method === 'dana') {
        html = `
            <img src="${paymentImages.dana}" style="width: 60px; height: 60px; object-fit: contain; margin-bottom: 12px;">
            <h3 style="margin-bottom: 12px;">Bayar dengan DANA</h3>
            <p>Bayar ke nomor DANA berikut:</p>
            <div ${numberStyle}>0823-6903-8053</div>
            <p style="font-size: 12px; margin-top: 8px;">a.n. <strong>MUJAHIDIN</strong></p>
            <p style="font-size: 12px; margin-top: 8px;">Setelah transfer, upload bukti pembayaran di bawah.</p>
        `;
    } else if (method === 'gopay') {
        html = `
            <img src="${paymentImages.gopay}" style="width: 60px; height: 60px; object-fit: contain; margin-bottom: 12px;">
            <h3 style="margin-bottom: 12px;">Bayar dengan GoPay</h3>
            <p>Bayar ke nomor GoPay berikut:</p>
            <div ${numberStyle}>0823-6903-8053</div>
            <p style="font-size: 12px; margin-top: 8px;">a.n. <strong>MUJAHIDIN</strong></p>
            <p style="font-size: 12px; margin-top: 8px;">Setelah transfer, upload bukti pembayaran di bawah.</p>
        `;
    } else if (method === 'bsi') {
        html = `
            <img src="${paymentImages.bsi}" style="width: 60px; height: 60px; object-fit: contain; margin-bottom: 12px;">
            <h3 style="margin-bottom: 12px;">Transfer Bank BSI</h3>
            <p>Transfer ke rekening BSI berikut:</p>
            <div ${numberStyle}>7181-6490-83</div>
            <p style="font-size: 12px;">a.n. <strong>MUJAHIDIN</strong></p>
            <p style="font-size: 12px; margin-top: 8px;">Setelah transfer, upload bukti pembayaran di bawah.</p>
        `;
    } else if (method === 'qris') {
        const rawPrice = Number(paymentData.price) || 0;
        // Dukung harga paket dasar maupun nominal QRIS yang sudah termasuk kode unik.
        const qrisPackageKeys = {
            3000: '3', 3420: '3',
            6000: '6', 6421: '6',
            10000: '10', 10452: '10',
            12000: '12', 12420: '12',
            15000: '15', 15942: '15',
            20000: '20', 20842: '20',
            26000: '26', 26415: '26',
            37000: '37', 37512: '37',
            39000: '39', 39845: '39',
            50000: '50', 50642: '50'
        };
        const qrisKey = qrisPackageKeys[rawPrice] || 'free';
        const qrisEntry = window.MUJA_QRIS_MATRIX && window.MUJA_QRIS_MATRIX[qrisKey];
        const qrisPayAmounts = {
            '3': 'Rp3.420',
            '6': 'Rp6.421',
            '10': 'Rp10.452',
            '12': 'Rp12.420',
            '15': 'Rp15.942',
            '20': 'Rp20.842',
            '26': 'Rp26.415',
            '37': 'Rp37.512',
            '39': 'Rp39.845',
            '50': 'Rp50.642'
        };
        let qrisMarkup = '';
        if (qrisEntry) {
            const bytes = Uint8Array.from(atob(qrisEntry.bits), c => c.charCodeAt(0));
            const size = Number(qrisEntry.size);
            const quiet = 4;
            let path = '';
            for (let i = 0; i < size * size; i++) {
                if (bytes[i >> 3] & (1 << (7 - (i & 7)))) {
                    const x = (i % size) + quiet;
                    const y = Math.floor(i / size) + quiet;
                    path += 'M' + x + ' ' + y + 'h1v1h-1z';
                }
            }
            const viewSize = size + quiet * 2;
            qrisMarkup = '<svg class="qris-image" role="img" aria-label="QRIS pembayaran" viewBox="0 0 ' + viewSize + ' ' + viewSize + '" xmlns="http://www.w3.org/2000/svg" style="width:min(100%,300px);height:auto;display:block;margin:12px auto;background:#fff;border-radius:12px;padding:8px;box-sizing:border-box;shape-rendering:crispEdges"><rect width="' + viewSize + '" height="' + viewSize + '" fill="#fff"/><path d="' + path + '" fill="#000"/></svg>';
        }
        const fixedAmount = qrisPayAmounts[qrisKey];
        const nominalHtml = fixedAmount
            ? '<div style="font-size:28px;font-weight:800;color:var(--gold-400);margin:12px 0;letter-spacing:1px;">' + fixedAmount + '</div><p style="font-size:11px;color:var(--text-muted);margin-bottom:12px;">Nominal QRIS sesuai paket. Bayar tepat sesuai angka tersebut.</p>'
            : '<div style="font-size:18px;font-weight:800;color:var(--gold-400);margin:12px 0;">' + formatRupiah(paymentData.price) + '</div><p style="font-size:11px;color:var(--text-muted);margin-bottom:12px;">QRIS BEBAS. Masukkan nominal sesuai total pesanan saat melakukan pembayaran.</p>';

        html = `
            <img src="${paymentImages.qris}" style="width:60px;height:60px;object-fit:contain;margin-bottom:12px;">
            <h3 style="margin-bottom:8px;">Scan QRIS</h3>
            <p style="margin-bottom:4px;">Scan QR Code berikut untuk melakukan pembayaran:</p>
            ${nominalHtml}
            ${qrisMarkup}
            <p style="font-size:12px;margin-top:8px;">Paket: <strong>${productName}</strong></p>
            <p style="font-size:12px;">Setelah pembayaran, upload bukti pembayaran di bawah.</p>
        `;
    }
    
    container.innerHTML = html;
}
