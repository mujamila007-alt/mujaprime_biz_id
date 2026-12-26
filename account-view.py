from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
from pathlib import Path
import shutil
host='https://www.mujaprime.biz.id'
def serve(route):
 r=route.request
 if not r.url.startswith(host+'/'):return route.abort()
 path=urlparse(r.url).path
 if path=='/api/shop':
  return route.fulfill(json=dict(ok=True,user={'id':'test','email':'shop@example.invalid','name':'Profil Tes'},orders=[dict(id='TEST-001',title='Produk Contoh',amount=10000,state='pending',created=1798230000000)],transfer='Simulasi'))
 if path.startswith('/api/'):return route.fulfill(json={'ok':True,'authenticated':False})
 f=Path('.'+path+('index.html' if path.endswith('/') else ''))
 if f.is_file():return route.fulfill(path=str(f))
 route.abort()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
 for w in (1100,360,1366):
  page=b.new_page(service_workers='block',viewport={'width':w,'height':980})
  page.set_default_timeout(6000)
  page.route('**/*',serve)
  page.on('pageerror',lambda err:print('JS error',str(err)[:110]))
  page.goto(host+'/akun-saya/')
  v=page.locator('#memberView')
  v.locator('.hero-profile').wait_for()
  assert v.locator(".info-row").count()==4
  for row in v.locator(".info-row").all():
   assert row.is_visible() and row.evaluate("e=>getComputedStyle(e).opacity")=="1"
  page.wait_for_function("document.readyState==='complete'")
  page.screenshot(path=f'account-{w}.jpg',animations='disabled')
  assert v.locator('.profile-name').inner_text()=='Profil Tes'
  assert 'shop@example.invalid' in v.inner_text() and 'TEST-001' in v.inner_text()
  assert 'Google terverifikasi' not in v.inner_text()
  assert v.locator('a[href^="https://wa.me/"]').count()==1
  assert page.evaluate('document.documentElement.scrollWidth')<=w+1
  v.locator('.quick-actions-grid button').click()
  d=v.locator('dialog[open]')
  page.screenshot(path=f'account-settings-{w}.jpg',animations='disabled')
  for tab in ['Tema Warna','Bahasa','Pesanan','Tukar Poin','Profil']:
   d.locator('.shop-menu button').filter(has_text=tab).click()
   if tab=='Tema Warna':d.locator('[data-color=blue]').click()
   if tab=='Bahasa':d.locator('[data-lang=id]').click()
   if tab=='Pesanan':assert 'TEST-001' in d.inner_text()
  assert d.locator('.btn-logout').is_visible()
  page.keyboard.press('Escape')
  d.wait_for(state='detached')
  page.close()
  print('Account OK',w)
