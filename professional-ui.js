/* MUJA PRIME progressive UX helpers. No business logic is replaced. */
(function(){
  'use strict';
  // User Join keeps its original verification form, events and result dialogs.
  const joinPage = /^\/user-join(?:\/index\.html|\/)?$/.test(location.pathname);
  if (joinPage) {
    const style = document.createElement('link');
    style.rel = 'stylesheet';
    style.href = '/toko.css?v=access-1';
    document.head.append(style);
  }

  function styleJoinPage() {
    const panel = document.querySelector('.wrap');
    const hero = panel?.querySelector('.hero');
    const card = panel?.querySelector('.card');
    const nav = document.querySelector('.mobile-nav-menu');
    if (!hero || !card || !nav || !card.querySelector('#joinButton')) return;
    document.body.classList.add('access-page');
    panel.classList.add('access-panel');
    panel.setAttribute('role', 'main');
    hero.classList.add('access-intro');
    hero.innerHTML = `<span class="access-kicker">Canva Pro</span>
        <h1>Masuk ke tim</h1>
        <p>Gunakan email yang terdaftar saat aktivasi.</p>
        <svg class="pass-art" aria-hidden="true" viewBox="0 0 250 174" fill="none">
  <g stroke="#a6f2da" opacity=".26"><ellipse cx="121" cy="90" rx="116" ry="49" transform="rotate(-26 121 90)"/><circle cx="124" cy="89" r="83"/><circle cx="124" cy="89" r="70"/></g>
  <g transform="rotate(-12 122 87)">
    <rect x="49" y="46" width="148" height="96" rx="18" fill="#ffbb64"/>
    <rect x="49" y="40" width="148" height="96" rx="18" fill="#14333f" stroke="#a9efd9" stroke-width="2"/>
    <circle cx="88" cy="83" r="24" fill="#235257"/>
    <g fill="#c0f6de"><circle cx="88" cy="76" r="8"/><path d="M74 98a14 12 0 1 1 28 0q-14 10-28 0"/></g>
    <path d="M126 72h45M126 86h29M70 118h56" stroke="#a9efd9" stroke-width="5" stroke-linecap="round"/>
    <circle cx="181" cy="122" r="25" fill="#8aebc7" stroke="#153e40" stroke-width="4"/>
    <path d="m170 122 7 7 14-15" stroke="#14333f" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
  </g>
  <path d="M195 9q2 15 16 17-14 2-16 17-2-15-16-17 14-2 16-17M34 70q1 10 11 11-10 1-11 11-1-10-11-11 10-1 11-11" fill="#ffc16d"/>
</svg>
    `;
    panel.querySelector('.chip')?.remove();
    panel.querySelector('.pills')?.remove();
    panel.querySelector('.foot')?.remove();
    const label = document.createElement('label');
    label.htmlFor = 'userEmail';
    label.textContent = 'Alamat email';
    card.querySelector('.field-label')?.replaceWith(label);
    card.querySelector('.ico')?.remove();
    card.querySelector('.input-wrap').insertAdjacentHTML('afterbegin', `<svg class="field-icon" aria-hidden="true" viewBox="0 0 24 24"><rect x="2.5" y="4.5" width="19" height="15" rx="4"/><path d="m4 7 7 5a2 2 0 0 0 2 0l7-5"/></svg>`);
    card.insertAdjacentHTML('beforeend', '<p class="access-hint">Akses belum tersedia? <a href="/kontak/">Hubungi admin</a></p>');
    document.querySelector('.muja-header .site-logo')?.insertAdjacentHTML('afterbegin',
      '<img class="site-logo-mark" src="/muja-mark.webp" width="32" height="32" alt="">');
    document.querySelector('.muja-header .header-wrapper')?.insertAdjacentHTML('beforeend',
      `<div class="access-tools">
        <button type="button" aria-label="Ganti tema" onclick="window.toggleTheme()"><svg viewBox="0 0 24 24"><path d="M20.7 14A9 9 0 0 1 10 3.3a9 9 0 1 0 10.7 10.7Z"/></svg></button>
        <a href="/kontak/" aria-label="Bantuan"><svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 2.8q-1 .4-1 2M12 17h.01"/></svg></a>
    </div>`);
    nav.querySelector('#themeToggleMobile')?.remove();
    nav.querySelector('a[href="/akun-saya/"]')?.insertAdjacentHTML('beforebegin',
      '<a class="mobile-nav-item" href="/user-join/"><span>Akses</span></a><a class="mobile-nav-item" href="/kontak/"><span>Bantuan</span></a>');
    panel.insertAdjacentHTML('afterend', `<footer class="access-legal">
    <a href="/tentang/">Tentang</a>
    <a href="/disclaimer/">Disclaimer</a>
    <a href="/kebijakan-privasi/">Kebijakan Privasi</a>
    <a href="/syarat-ketentuan/">Syarat &amp; Ketentuan</a>
</footer>`);
  }

  const ready = (fn) => document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', fn, {once:true}) : fn();
  ready(() => {
    if (joinPage) styleJoinPage();
    document.documentElement.classList.add('muja-pro-ui');
    if (document.body) document.body.dataset.mujaUi = 'professional';

    // Better accessibility without changing handlers.
    document.querySelectorAll('a[target="_blank"]').forEach(a => a.setAttribute('rel','noopener noreferrer'));
    document.querySelectorAll('img').forEach(img => {
      if (!img.hasAttribute('loading')) img.loading = 'lazy';
      if (!img.hasAttribute('decoding')) img.decoding = 'async';
    });

    // Mark the correct bottom-nav item active according to route.
    const path = location.pathname.replace(/\/+$/,'') || '/';
    document.querySelectorAll('.mobile-nav a[href], .bottom-nav a[href]').forEach(a => {
      let href = a.getAttribute('href') || '';
      if (!href || href.startsWith('javascript:') || href.startsWith('#')) return;
      try {
        const p = new URL(href, location.origin).pathname.replace(/\/+$/,'') || '/';
        const productPage = /^\/(detail-produk|list-produk(?:-2)?)(?:\.html)?$/.test(path);
        const active = p === '/' ? path === '/' : path === p || path.startsWith(p + '/') ||
          (productPage && p === '/semua-produk');
        a.classList.toggle('active', active);
        if (active) a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current');
      } catch(_) {}
    });

    // Consistent 24px line icons. Keep existing links, badges and event handlers.
    const navPaths = {
      '/': 'M3 10.5 10.2 4a2.7 2.7 0 0 1 3.6 0L21 10.5v7.2a3.3 3.3 0 0 1-3.3 3.3H15v-5a3 3 0 0 0-6 0v5H6.3A3.3 3.3 0 0 1 3 17.7Z',
      '/semua-produk': 'M4 8.5a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2l1 9a3.2 3.2 0 0 1-3.2 3.5H6.2A3.2 3.2 0 0 1 3 17.5ZM8 10V7a4 4 0 0 1 8 0v3',
      '/akun-saya': 'M16.4 7.2a4.4 4.4 0 1 1-8.8 0 4.4 4.4 0 0 1 8.8 0ZM4 19c.4-3.2 3.4-5 8-5s7.6 1.8 8 5a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z',
      '/kontak': 'M4 14v-3a8 8 0 0 1 16 0v5q0 5-7 5M4 11h2a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-3a2 2 0 0 1 1-2ZM20 11h-2a2 2 0 0 0-2 2v3a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-1-2Z',
      '/user-join': 'M12 3l8 3v6q0 6-8 10-8-4-8-10V6ZM8.5 12l2.5 2.5 5-5',
      cart: 'M2 4h1.5q1 0 1.3 1.5L7 14q.4 1.5 2 1.5h8q1.6 0 2-1.5l2-6H5.5M10 20a1 1 0 1 1-2 0 1 1 0 1 1 2 0m9 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0',
      menu: 'M4 6h16M4 12h12M4 18h16',
      search: 'M17.5 10.5a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5L21 21'
    };
    function navIcon(el, key) {
      if (!navPaths[key]) return;
      el.querySelector(':scope > svg')?.remove();
      el.insertAdjacentHTML('afterbegin', `<svg aria-hidden="true" class="mp-nav-icon" viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round"><path d="${navPaths[key]}"/></svg>`);
    }
    document.querySelectorAll('.mobile-nav .mobile-nav-item').forEach(el => {
      if (el.id === 'aiChatNavTrigger') navIcon(el, '/kontak');
      else if (el.hasAttribute('data-access')) navIcon(el, '/user-join');
      else if (el.matches('[onclick*="toggleCart"]')) navIcon(el, 'cart');
      else if (el.pathname) navIcon(el, el.pathname.replace(/\/+$/, '') || '/');
    });
    document.querySelectorAll('.muja-header .menu-toggle').forEach(el => {
      el.setAttribute('aria-label', 'Buka menu');
      navIcon(el, 'menu');
    });
    document.querySelectorAll('.muja-header .search-toggle').forEach(el => navIcon(el, 'search'));
    document.querySelectorAll('.muja-header [onclick*="toggleCart"]').forEach(el => navIcon(el, 'cart'));

    const search = document.querySelector('#storeSearch');
    if (search) {
      const toggle = document.querySelector('#header .search-toggle');
      const input = search.querySelector('input');
      function setSearch(open) {
        search.classList.toggle('open', open);
        toggle.setAttribute('aria-expanded', String(open));
        if (open) input.focus();
      }
      toggle.addEventListener('click', () => setSearch(!search.classList.contains('open')));
      search.addEventListener('keydown', event => {
        if (event.key === 'Escape') {
          setSearch(false);
          toggle.focus();
        }
      });
      document.addEventListener('pointerdown', event => {
        if (search.classList.contains('open') && !search.contains(event.target) && !toggle.contains(event.target)) {
          setSearch(false);
        }
      });
      navIcon(document.querySelector('#header .header-actions a[href="/akun-saya/"]'), '/akun-saya');
      navIcon(search.querySelector('button'), 'search');
    }

    const cartTab = document.querySelector('.mobile-nav [onclick*="toggleCart"]');
    if (cartTab && !cartTab.querySelector('[data-cart-badge]')) {
      cartTab.insertAdjacentHTML('beforeend', '<b class="dock-count" data-cart-badge></b>');
      window.MujaCart?.updateBadge();
    }
    const icons = {
      home:['#ffad68','M3 10l9-7 9 7v11h-6v-7H9v7H3Z'],
      products:['#79bbff','M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z'],
      points:['#f7c15f','M3 9h18v4H3zM5 13v8h14v-8M12 9v12M12 9C2 9 6 0 10 5l2 4 2-4c4-5 8 4-2 4'],
      profile:['#63b5ff','M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0'],
      security:['#5ed6ac','M12 2l9 4v5q-1 8-9 11-8-3-9-11V6zM8 12l3 3 5-6'],
      theme:['#c59bff','M12 2a10 10 0 1 0 0 20c5 0-2-7 4-7 9 0 5-13-4-13M7 10h.1M11 6h.1M16 8h.1'],
      language:['#6bd4ed','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20'],
      orders:['#ff9c87','M5 3h14v19l-4-2-3 2-3-2-4 2zM9 8h6M9 13h4'],
      video:['#f693ac','M3 5h18v14H3zM10 9l5 3-5 3z'],
      help:['#76dfc6','M3 16v-5a9 9 0 0 1 18 0v5M3 12h4v6H3zM17 12h4v6h-4zM18 18q0 4-6 3'],
      top:['#ffd576','M7 3h10v6a5 5 0 0 1-10 0zM7 5H2q0 7 6 7M17 5h5q0 7-6 7M12 14v7M7 21h10'],
      info:['#a8b9d8','M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v6M12 7v.2']
    };
    const routes = {'/':'home','/tutorial':'video','/semua-produk':'products','/tukar-point':'points',
      '/top-pembeli':'top','/kontak':'help','/kebijakan-privasi':'security','/syarat-ketentuan':'orders','/akun-saya':'profile'};
    document.querySelectorAll('.muja-sidebar .sidebar-menu a[href], #settingsModal .settings-tab').forEach(el => {
      const route = el.pathname?.replace(/\/+$/, '') || '/';
      if (el.pathname && route === path) el.setAttribute('aria-current','page');
      if (el.querySelector('svg')) return;
      const tab = el.dataset.settingsTab;
      const icon = tab === 'redeems' ? 'points' : tab || routes[route];
      const [color, d] = icons[icon] || icons.info;
      el.insertAdjacentHTML('afterbegin', `<span class="menu-symbol" aria-hidden="true" style="--symbol:${color}"><svg viewBox="0 0 24 24" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg></span>`);
    });

    const modal = document.getElementById('settingsModal');
    const profile = modal?.querySelector('#settingsPanelProfile');
    if (profile && !profile.querySelector('#pref-dark')) {
      profile.insertAdjacentHTML('afterbegin', `<div class="setting-card">
    <div class="setting-title">Tampilan perangkat</div>
    <div class="setting-sub">Pilihan ini disimpan di browser ini.</div>
    <label class="device-choice">Mode gelap<input type="checkbox" role="switch" id="pref-dark"></label>
    <label class="device-choice">Teks lebih besar<input type="checkbox" role="switch" id="pref-large"></label>
    <label class="device-choice">Mode ringan<input type="checkbox" role="switch" id="pref-lite" aria-describedby="liteHint"></label>
    <small id="liteHint">Kurangi animasi, bayangan, dan ilustrasi.</small>
</div>`);
      const dark = profile.querySelector('#pref-dark');
      dark.addEventListener('change', () => {
        if (dark.checked !== document.body.classList.contains('light-mode')) return;
        window.toggleTheme();
      });
      const dialog = modal.querySelector('.settings-modal-lg');
      const close = modal.querySelector('.modal-close-btn');
      dialog.setAttribute('role', 'dialog');
      dialog.setAttribute('aria-modal', 'true');
      dialog.setAttribute('aria-label', 'Pengaturan akun');
      close.setAttribute('aria-label', 'Tutup pengaturan');
      const tabs = modal.querySelectorAll('.settings-tab');
      const syncTabs = () => {
        tabs.forEach(tab => tab.setAttribute('aria-pressed', String(tab.classList.contains('active'))));
        dialog.scrollTop = 0;
      };
      tabs.forEach(tab => tab.addEventListener('click', syncTabs));
      let opener;
      new MutationObserver(() => {
        if (modal.classList.contains('open')) {
          opener = document.activeElement;
          dark.checked = !document.body.classList.contains('light-mode');
          window.switchSettingsTab('profile');
          syncTabs();
          close.focus();
        } else if (document.activeElement === document.body || modal.contains(document.activeElement)) {
          opener?.focus();
        }
      }).observe(modal, {attributes:true, attributeFilter:['class']});
      modal.addEventListener('keydown', event => {
        if (event.key === 'Escape') close.click();
        if (event.key !== 'Tab') return;
        const controls = [...dialog.querySelectorAll('button:not(:disabled),input,a[href]')].filter(el => el.offsetWidth);
        const first = controls[0], last = controls[controls.length - 1];
        if ((event.shiftKey && event.target === first) || (!event.shiftKey && event.target === last)) {
          event.preventDefault();
          (event.shiftKey ? last : first).focus();
        }
      });
      modal.querySelector('#settingsPanelTheme .setting-title').textContent = 'Warna tema';
      modal.querySelector('#settingsPanelTheme .setting-sub').textContent = 'Pilih warna aksen tombol dan menu aktif.';
      modal.querySelector('#settingsPanelLanguage .setting-title').textContent = 'Bahasa akun';
      modal.querySelector('#settingsPanelLanguage .setting-sub').textContent = 'Pilih bahasa untuk informasi akun.';
    }

    for (const key of ['lite','large']) {
      const input = document.getElementById('pref-' + key);
      const apply = enabled => {
        document.body.toggleAttribute('data-' + key, enabled);
        if (input) input.checked = enabled;
      };
      try { apply(localStorage.getItem('muja_ui_' + key) === '1'); } catch {}
      input?.addEventListener('change', () => {
        apply(input.checked);
        try { localStorage.setItem('muja_ui_' + key, input.checked ? '1' : '0'); } catch {}
      });
    }

    // Keep fixed header visually stable when scrolling.
    const header = document.querySelector('.muja-header');
    if (header) {
      const updateHeader = () => header.classList.toggle('scrolled', window.scrollY > 8);
      updateHeader();
      addEventListener('scroll', updateHeader, {passive:true});
    }

    // Lightweight online/offline feedback.
    const network = document.createElement('div');
    network.id = 'mujaNetworkStatus';
    network.setAttribute('role','status');
    network.setAttribute('aria-live','polite');
    document.body.appendChild(network);
    const updateNetwork = () => {
      const offline = navigator.onLine === false;
      network.textContent = offline ? 'Koneksi internet terputus' : 'Koneksi kembali online';
      network.classList.toggle('show', offline);
      if (!offline) {
        network.classList.add('show');
        clearTimeout(network._hideTimer);
        network._hideTimer = setTimeout(() => network.classList.remove('show'), 1800);
      }
    };
    addEventListener('offline', updateNetwork);
    addEventListener('online', updateNetwork);
    if (navigator.onLine === false) updateNetwork();

    // Escape closes existing overlays if their native close APIs/classes exist.
    addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      const sideToggle = document.querySelector('#sidebar-toggle');
      if (sideToggle && sideToggle.checked) sideToggle.checked = false;
      const cart = document.querySelector('.cart-sidebar.open');
      if (cart && typeof window.toggleCart === 'function') { try { window.toggleCart(); } catch(_) {} }
      document.querySelectorAll('.modal-overlay.active,.modal.active,.registration-overlay.active').forEach(el => {
        const close = el.querySelector('[data-close],.close-btn,.modal-close,.cart-close');
        if (close) close.click();
      });
    });

    // Prevent accidental horizontal overflow from long values/URLs.
    document.querySelectorAll('td, .info-value, .value, .val').forEach(el => {
      el.style.overflowWrap = el.style.overflowWrap || 'anywhere';
    });
  });
})();
