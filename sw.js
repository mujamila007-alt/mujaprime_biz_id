// MujaPrime service worker - performance safe mode
// Build: 20261226-v32
const MUJA_BUILD_VERSION = '20261226-v32';
const STATIC_CACHE = 'muja-static-' + MUJA_BUILD_VERSION;
const PAGE_CACHE = 'muja-pages-' + MUJA_BUILD_VERSION;
const CACHE_PREFIX = 'muja-';

self.addEventListener('install', event => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX) && ![STATIC_CACHE, PAGE_CACHE].includes(k)).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', event => {
  // Halaman lama masih mungkin mengirim MUJA_CLEAR_CACHE. Jangan hapus cache berulang kali.
  if (event.data && event.data.type === 'MUJA_CLEAR_CACHE' && event.data.force === true) {
    event.waitUntil((async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter(k => k.startsWith(CACHE_PREFIX)).map(k => caches.delete(k)));
    })());
  }
});

function isApi(url) {
  return url.origin === self.location.origin && url.pathname.startsWith('/api/');
}

function isStaticAsset(request, url) {
  if (request.destination && ['style','script','image','font'].includes(request.destination)) return true;
  return /\.(?:css|js|png|jpg|jpeg|webp|svg|gif|ico|woff2?|ttf)(?:$|\?)/i.test(url.pathname + url.search);
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  const networkPromise = fetch(request).then(response => {
    if (response && response.ok && !/\b(?:private|no-store|no-cache)\b/i.test(response.headers.get('Cache-Control') || '')) cache.put(request, response.clone()).catch(()=>{});
    return response;
  }).catch(() => null);
  return cached || (await networkPromise) || Response.error();
}

async function networkFirstPage(request) {
  const cache = await caches.open(PAGE_CACHE);
  try {
    const response = await fetch(request);
    if (response && response.ok && !/\b(?:private|no-store|no-cache)\b/i.test(response.headers.get('Cache-Control') || '')) cache.put(request, response.clone()).catch(()=>{});
    return response;
  } catch (_) {
    return (await cache.match(request)) || Response.error();
  }
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);

  if (url.origin !== self.location.origin) return;
  if (isApi(url) || /^\/(?:admin|status-|payment|user-join|akun-saya|login|daftar|register|checkout|keranjang|riwayat|tukar-poin|auth)/i.test(url.pathname) || url.searchParams.has('token') || url.searchParams.has('code')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  if (request.mode === 'navigate') {
    if (/^\/(admin|status-|payment|user-join|akun-saya)/.test(url.pathname)||url.searchParams.has('token'))return;
    event.respondWith(networkFirstPage(request));
    return;
  }

  if (isStaticAsset(request, url)) {
    event.respondWith(staleWhileRevalidate(request));
  }
});

// Never place payment images, names or amounts on the lock screen.
self.addEventListener('push',event=>{
  const {orderId}=event.data?.json()||{};
  if(!/^[a-f0-9]{64}$/.test(orderId))return;
  event.waitUntil((async()=>{
    const windows=await self.clients.matchAll({type:'window',includeUncontrolled:true});
    const active=windows.find(w=>w.focused&&new URL(w.url).pathname.startsWith('/admin'));
    if(active)active.postMessage({type:'mp-order',orderId});
    await self.registration.showNotification('MUJA PRIME · Pesanan baru',{
      body:'Bukti pembayaran diterima. Ketuk untuk memeriksa di dashboard.',
      tag:'mp-'+orderId,requireInteraction:true,vibrate:[450,160,450,300,450],data:{orderId}
    });
  })());
});
self.addEventListener('notificationclick',event=>{
  const id=event.notification.data?.orderId;
  if(!/^[a-f0-9]{64}$/.test(id))return;
  event.notification.close();
  event.waitUntil(self.clients.openWindow('/admin.html#bukti='+id));
});
