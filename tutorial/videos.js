(() => {
  const defaults = ['Cara memesan produk','Cara daftar akun','Cara login ke akun','Cara membayar dengan QRIS','Cara menukar poin'].map(title => ({title,id:''}));
  const doc = () => window.db.collection('settings').doc('tutorial_videos');
  const valid = id => typeof id === 'string' && /^[\w-]{11}$/.test(id);
  const link = id => 'https://www.youtube.com/watch?v=' + id;
  function parse(value) {
    if (!value) return '';
    try {
      const url = new URL(/^https?:\/\//i.test(value) ? value : 'https://' + value);
      const host = url.hostname.replace(/^(www|m|music)\./,'');
      const [,type,code] = url.pathname.split('/');
      if (host === 'youtu.be' && valid(type)) return type;
      if (['youtube.com','youtube-nocookie.com'].includes(host)) {
        const id = type === 'watch' ? url.searchParams.get('v') : ['shorts','embed','live'].includes(type) && code;
        if (valid(id)) return id;
      }
    } catch {}
    throw Error('Tautan YouTube tidak valid.');
  }
  async function read() {
    const snap = await doc().get();
    if (!snap.exists) return defaults;
    const items = snap.data().items;
    if (!Array.isArray(items) || !items.every(v => typeof v?.title === 'string' && (v.id === '' || valid(v.id)))) throw Error();
    return items;
  }
  const make = (tag,label) => {
    const el = document.createElement(tag);
    if (label) el.textContent = label;
    return el;
  };
  const editor = document.querySelector('#videoEditor');
  const root = editor || document.querySelector('main');
  const find = selector => root.querySelector(selector);
  const status = find('[role=status]');
  if (editor) {
    const rows = find('#rows'), fields = find('fieldset'), load = find('#loadLessons');
    function add({title='',id=''} = {}) {
      const row = make('div'), name = make('input'), url = make('input'), remove = make('button','Hapus');
      name.placeholder = 'Judul tutorial';
      name.maxLength = 120;
      name.value = title;
      url.placeholder = 'Tautan YouTube (opsional)';
      url.value = id ? link(id) : '';
      for (const input of [name,url]) input.setAttribute('aria-label',input.placeholder);
      remove.type = 'button';
      remove.onclick = () => { row.remove(); status.textContent = 'Klik Simpan daftar untuk menerapkan perubahan.'; };
      row.append(name,url,remove);
      rows.append(row);
      return name;
    }
    load.onclick = async () => {
      load.disabled = true;
      status.textContent = 'Memuat…';
      try {
        (await read()).forEach(add);
        fields.hidden = false;
        load.hidden = true;
        status.textContent = '';
      } catch {
        status.textContent = 'Daftar gagal dimuat. Coba lagi.';
        load.disabled = false;
      }
    };
    fields.oninput = () => status.textContent = 'Perubahan belum disimpan.';
    find('#addLesson').onclick = () => { add().focus(); fields.oninput(); };
    find('#saveLessons').onclick = async () => {
      const items = [];
      for (const row of rows.children) {
        const [name,url] = row.querySelectorAll('input');
        const title = name.value.trim();
        if (!title) { name.focus(); status.textContent = 'Isi judul tutorial.'; return; }
        try { items.push({title,id:parse(url.value.trim())}); }
        catch (e) { url.focus(); status.textContent = e.message; return; }
      }
      if (!items.length && !confirm('Kosongkan seluruh daftar tutorial?')) return;
      fields.disabled = true;
      status.textContent = 'Menyimpan…';
      try {
        await doc().set({items});
        status.textContent = 'Daftar tutorial tersimpan.';
      } catch {
        status.textContent = 'Gagal menyimpan. Periksa sesi admin dan koneksi.';
      } finally { fields.disabled = false; }
    };
    return;
  }
  const list = find('#lessons'), search = find('input'), watch = find('#watch');
  const frameBox = watch.querySelector('div'), heading = watch.querySelector('h2');
  let trigger;
  watch.querySelector('button').onclick = () => {
    frameBox.replaceChildren();
    watch.hidden = true;
    (trigger?.isConnected ? trigger : search).focus();
  };
  function play({title,id},button) {
    trigger = button;
    const frame = make('iframe');
    frame.title = title;
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    frame.src = 'https://www.youtube-nocookie.com/embed/' + id + '?autoplay=1&rel=0';
    heading.textContent = title;
    watch.querySelector('a').href = link(id);
    frameBox.replaceChildren(frame);
    watch.hidden = false;
    heading.focus({preventScroll:true});
    watch.scrollIntoView();
  }
  read().then(items => {
    function render() {
      list.replaceChildren();
      const matches = items.filter(v => v.title.toLowerCase().includes(search.value.trim().toLowerCase()));
      status.textContent = matches.length ? '' : items.length ? 'Tutorial tidak ditemukan.' : 'Belum ada tutorial.';
      for (const item of matches) {
        const row = make('article'), title = make('div',item.title);
        if (item.id) {
          const img = make('img'), button = make('button','▶ Putar');
          img.alt = '';
          img.loading = 'lazy';
          img.src = 'https://i.ytimg.com/vi/' + item.id + '/mqdefault.jpg';
          img.onerror = () => img.remove();
          button.setAttribute('aria-label','Putar ' + item.title);
          button.onclick = () => play(item,button);
          row.append(img,title,button);
        } else row.append(title,make('span','Segera hadir'));
        list.append(row);
      }
    }
    search.oninput = render;
    render();
  }).catch(() => {
    const retry = make('button','Coba lagi');
    retry.onclick = () => location.reload();
    status.textContent = 'Tutorial belum bisa dimuat. ';
    status.append(retry);
  });
})();