const icons={
 menu:'M4 6h16M4 12h16M4 18h16',moon:'M20 15A9 9 0 0 1 9 3a9 9 0 1 0 11 12Z',sun:'M8 12a4 4 0 1 0 8 0a4 4 0 1 0-8 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
 search:'M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0M16 16l6 6',
 cart:'M2 3h3l3 13h11l3-10H6M10 20a1 1 0 1 0-2 0 1 1 0 1 0 2 0M20 20a1 1 0 1 0-2 0 1 1 0 1 0 2 0',
 user:'M16 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21a8 7 0 0 1 16 0',
 home:'M3 10l9-7 9 7v11h-6v-7H9v7H3Z',grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
 help:'M3 12a9 9 0 0 1 18 0v5a4 4 0 0 1-4 4h-5M3 12h4v6H5a2 2 0 0 1-2-2zM21 12h-4v6h4',
 box:'M3 7l9-5 9 5v10l-9 5-9-5ZM3 7l9 5 9-5M12 12v10M7 5l9 5v5',
 spark:'M9 2l2 7 7 2-7 2-2 7-2-7-6-2 6-2ZM19 2v5m-2-2h5M19 15v7m-3-3h6',
 rocket:'M6 13C9 6 15 2 22 2c0 7-4 13-11 16ZM6 13H2l5-6h4m0 11v4l6-5v-4M6 17l-4 5M15 8h1'
}
const icon=k=>'<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" fill="none"><path d="'+icons[k]+'"/></svg>'
const el=s=>document.querySelector(s)
document.querySelectorAll('[data-icon]').forEach(n=>n.insertAdjacentHTML('afterbegin',icon(n.dataset.icon)))
document.querySelectorAll('#mobile a').forEach(a=>{if(location.pathname===a.pathname)a.setAttribute('aria-current','page')})
const info={
 'Tukar Poin':'Penukaran poin belum dibuka. Saldo poin tersedia di halaman akun.',
 'Top Pembeli':'Belum ada peringkat pembeli yang diterbitkan.',
 'Kontak':'<a href="https://wa.me/6285380176170" rel="noreferrer">Hubungi admin melalui WhatsApp ↗</a>',
 'Tentang':'MUJA PRIME adalah toko produk digital resmi Mujahid.',
 'Disclaimer':'Katalog menampilkan produk yang diterbitkan admin. Pemesanan dan pembayaran belum dibuka.',
 'Kebijakan Privasi':'Pendaftaran menyimpan nama, nomor WhatsApp, email, dan data autentikasi di Cloudflare D1. Cookie digunakan untuk sesi masuk. Untuk permintaan terkait akun, hubungi admin.',
 'Syarat & Ketentuan':'Gunakan data milik sendiri saat mendaftar. Jangan bagikan kata sandi. Pemesanan belum tersedia.'
}
const menu='<a href="/">Beranda</a><a href="/semua-produk/">Semua Produk</a>'+Object.keys(info).map(k=>'<button data-do="'+k+'">'+k+'</button>').join('')
el('#strip').innerHTML=menu
const modal=el('dialog')
function panel(title,html){
 el('dialog h2').textContent=title;el('#body').innerHTML=html
 if(!modal.open)modal.showModal()
}
function theme(light){
 document.documentElement.classList.toggle('light',light)
 el('[data-do="theme"]').innerHTML=icon(light?'sun':'moon')
}
try{theme(localStorage.getItem('mp-display')==='light');el('#install').hidden=sessionStorage.getItem('mp-hide')==='1'}catch{}
let installEvent
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installEvent=e})
document.addEventListener('click',e=>{
 const k=e.target.closest('[data-do]')?.dataset.do
 if(!k)return
 if(k==='menu')panel('MUJA PRIME',menu+'<a href="/akun-saya/">Akun saya</a>')
 if(k==='theme'){const light=!document.documentElement.classList.contains('light');theme(light);try{localStorage.setItem('mp-display',light?'light':'dark')}catch{}}
 if(k==='dismiss'){el('#install').hidden=true;try{sessionStorage.setItem('mp-hide','1')}catch{}}
 if(k==='close')modal.close()
 if(k==='cart')panel('Keranjang','<p>Keranjang masih kosong.</p><a href="/semua-produk/">Lihat semua produk →</a>')
 if(k==='install'){if(installEvent){installEvent.prompt();installEvent=null}else panel('Install MujaPrime Desktop','<p>Di Chrome, buka menu ⋮ → Transmisikan, simpan, dan bagikan → Instal halaman sebagai aplikasi. Jika opsi ini tidak tersedia, pilih Buat pintasan.</p>')}
 if(info[k])panel(k,info[k])
})
modal.onclick=e=>{if(e.target===modal)modal.close()}
async function hero(){
 const banner=el('.hero')
 let slides=[['Resmi Mujahid Store','BELANJA AMAN & TERPERCAYA','Produk berkualitas langsung dari Mujahid Official Store'],['Free Shipping','SUPER MURAH CUYY!','Semua Produk Yang Disediakan Mujahid Pastinya Murah']]
 let active=0
 function render(i){
  active=i;banner.classList.toggle('alt',!!i)
  const [tag,title,copy]=slides[i]
  banner.querySelector('.tag').innerHTML=icon(i?'rocket':'spark')+esc(tag.toUpperCase())
  banner.querySelector('h1').textContent=title
  banner.querySelector('p').textContent=copy
  banner.querySelectorAll('button').forEach((b,n)=>{b.setAttribute('aria-pressed',String(i===n));b.onclick=()=>render(n)})
 }
 render(0)
 try{const res=await api("banners");if(res.slides.length){slides=res.slides;banner.querySelector(".dots").innerHTML=slides.map((s,i)=>'<button aria-label="Banner '+(i+1)+'"></button>').join("");render(0)}}catch{}
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches)setInterval(()=>{if(!document.hidden&&!banner.matches(':hover,:focus-within')&&!modal.open)render((active+1)%slides.length)},6000)
}
function storefront(products){
 const query=(url.searchParams.get('q')||'').trim().slice(0,100)
 el('#search input').value=query
 const home=url.pathname==='/'&&!query
 el('#homeTop').hidden=false
 const groups=new Map()
 for(const p of products){
 const label=p.category||'Produk'
 if(query&&!(p.name+' '+label).toLowerCase().includes(query.toLowerCase()))continue
 if(!groups.has(label))groups.set(label,[])
 groups.get(label).push(p)
 }
 const entries=[...groups]
 const heading=(s,i)=>'<h2 class="title" id="group-'+i+'">'+icon('box')+esc(s)+'</h2>'
 app.innerHTML=(home?'<section class="hero"><div class="tag"></div><h1></h1><p></p><div class="dots"><button aria-label="Banner 1"></button><button aria-label="Banner 2"></button></div></section>':'<h1>'+(query?'Hasil pencarian “'+esc(query)+'”':'Semua Produk')+'</h1>')+
 (entries.length?'<div class="groups">'+entries.map(([g,list],i)=>'<a href="#group-'+i+'">'+esc(g)+'<span>'+list.length+'</span></a>').join('')+'</div>'+entries.map(([g,list],i)=>heading(g,i)+'<div class="grid products">'+list.map(p=>'<a class="card" href="/?'+(p.method==='direct'?'item':'parent')+'='+encodeURIComponent(p.id)+'">'+picture(p)+'<h2>'+esc(p.name)+'</h2>'+(p.method==='direct'?'<p>'+money(p.price)+'</p>':'')+'</a>').join('')+'</div>').join(''):(home?heading('Semua Produk',0):'')+'<div class="zero">'+(query?'Produk tidak ditemukan. <a href="/semua-produk/">Hapus pencarian</a>':'Belum ada produk.')+'</div>')
 if(home)hero()
}
