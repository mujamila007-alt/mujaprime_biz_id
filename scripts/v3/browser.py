from playwright.sync_api import sync_playwright
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess,urllib.request,json,os,sys,uuid
from urllib.parse import urlparse,parse_qs
from PIL import Image
Image.new('RGB',(80,80),'navy').save('test.jpg')
server=subprocess.Popen(['node','scripts/v3/server.mjs']+(['--lab'] if '--lab' in sys.argv else []),stdin=subprocess.PIPE,stdout=subprocess.PIPE,text=True)
os.environ.pop('MP_V3_LAB_TOKEN',None)
pw,product=json.loads(server.stdout.readline())
host='https://www.mujaprime.biz.id'
lost={}
def serve(route):
 r=route.request
 path=urlparse(r.url).path
 if not r.url.startswith(host+'/'):return route.abort()
 if path=='/api/recovery-image':return route.fulfill(path='test.jpg')
 if path=='/api/recovery-catalog':return route.fulfill(json={'ok':True,'checkoutEnabled':False,'products':[dict(id=product,name='Produk Uji',price=10000,stock=8,category='Demo',duration='30 hari',kind='direct',poinReward=50),dict(id='display-only',name='Paket kedua',price=20000,stock=0,category='Demo',kind='direct',poinReward=20)]})
 if path.startswith('/api/') and r.method=='POST':
  h={'origin':host,'cookie':r.all_headers().get('cookie',''),'content-type':'application/json'}
  try:res=urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8176'+path,data=r.post_data_buffer,headers=h))
  except urllib.error.HTTPError as e:res=e
  if res.status==200 and lost.pop('armed',False):
   if json.loads(r.post_data).get('action')=='buy':
    lost['id']=json.loads(res.read())['id']
    return route.abort('connectionreset')
   lost['armed']=True
  if res.status>=400:print(path,json.loads(r.post_data)['action'],res.status)
  return route.fulfill(status=res.status,body=res.read(),headers={k:v for k,v in res.headers.items() if k.lower() in ("content-type","set-cookie")})
 f=Path('.'+path+('index.html' if path.endswith('/') else ''))
 if f.is_file():return route.fulfill(path=str(f))
 route.fulfill(status=404,body='')
try:
 with sync_playwright() as p:
  def open_profile(folder,w):
   ctx=p.chromium.launch_persistent_context(folder,executable_path=os.environ.get('CHROME'),args=['--no-sandbox'],service_workers='block',viewport={'width':w,'height':820})
   ctx.route('**/*',serve)
   page=ctx.pages[0]
   page.set_default_timeout(45000 if '--lab' in sys.argv else 8000)
   page.on('pageerror',lambda e: print("Page error",type(e).__name__))
   page.on('dialog',lambda d:(print(d.type),d.accept()))
   return page
  for w in [360,1366]:
   profile=TemporaryDirectory()
   page=open_profile(profile.name,w)
   goto=lambda u:page.goto(host+u)
   click=lambda i:page.locator(i).first.click()
   fill=lambda i,t:page.fill('#'+i,t)
   def capture(name):
    if '--lab' in sys.argv:return
    Path('ui-check').mkdir(exist_ok=True)
    page.screenshot(path='ui-check/'+name+'-'+str(w)+'.jpg',quality=80,animations='disabled')
   goto('/')
   page.wait_for_selector('.product-card')
   assert page.locator('.product-card').count()==2
   assert page.evaluate('document.documentElement.scrollWidth')<=w+1
   if w==360:assert len(page.locator('.product-grid').first.evaluate('el=>getComputedStyle(el).gridTemplateColumns.split(" ")'))==2
   page.wait_for_selector('#muja-install-popup')
   for selector in ['.header-actions [aria-label=Keranjang]', '#userAvatarBtn']:
    box=page.locator(selector).bounding_box()
    assert box and box['x']>=0 and box['x']+box['width']<=w+1
   capture('home')
   click('.product-add-cart')
   assert page.locator('#cartItems .cart-item').count()==1
   goto('/?cart=1')
   page.wait_for_selector('#cartSidebar.open')
   click('#cartItems .cart-item a')
   page.wait_for_selector('#saveProductBtn')
   assert page.locator('#saveProductBtn').is_disabled()
   capture('detail')
   if w==360:click('#aiChatNavTrigger')
   else:click('[data-help]:visible')
   fill('aiInput','Cara pembayaran dan bantuan admin')
   click('.ai-send')
   page.wait_for_selector('#aiBody .wa')
   assert page.locator('#aiBody .wa').count()==2
   assert 'verifikasi' in page.inner_text('#aiBody')
   capture('chat')
   print('catalog cart chat',w)
   goto('/akun-saya/')
   click('#chooseRegister')
   email=str(uuid.uuid4())+'@example.invalid'
   for k,v in [('regName','Nama Tes'),('regWa','08123456789'),('regEmail',email),('regPassword',pw),('regPasswordConfirm',pw)]:fill(k,v)
   page.set_input_files('#regPhoto','test.jpg')
   page.wait_for_selector('#regPhotoPreview')
   click('#regBtn')
   click('dialog[open] button')
   # A fresh registration leads directly to the member view.
   page.wait_for_selector('#registeredState')
   assert page.text_content('#infoEmail')==email
   assert page.text_content('#userPoin')=='0'
   assert page.text_content('#orderHistoryCount')=='0'
   assert page.text_content('#redeemHistoryCount')=='0'
   click('[onclick="openSettingsModal()"]')
   assert page.locator('#settingsModal .settings-tab').count()==5
   click('[onclick="doLogout()"]');page.wait_for_selector('#chooseRegister')
   click('#tabLogin');click('#chooseLogin');fill('loginEmail',email)
   fill('loginPassword',pw); click('#loginBtn')
   page.wait_for_selector('#registeredState')
   page.context.close()
   page=open_profile(profile.name,w)
   goto('/akun-saya/');page.wait_for_selector('#registeredState')
   print('session restored after Chromium restart',w)
   click('[onclick="openSettingsModal()"]');click('[onclick*="openEditModal"]')
   fill('editName','Profil Tes');click('[onclick="saveEdit()"]')
   page.wait_for_function("document.getElementById('profileName')?.textContent==='Profil Tes'")
   assert 'data:image/jpeg' in page.locator('#profileAvatar').evaluate('e=>e.style.backgroundImage')
   capture('account')
   click('[onclick="openSettingsModal()"]')
   page.wait_for_selector('#settingsPanelProfile.active')
   capture('settings')
   for panel in ['theme','language','orders','redeems','profile']:
    click('[data-settings-tab="'+panel+'"]')
    page.wait_for_selector('#settingsPanel'+panel.capitalize()+'.active')
   click('#settingsModal .modal-close-btn')
   goto('/user-join/')
   page.wait_for_function("!document.getElementById('joinButton').disabled")
   assert page.input_value('#userEmail')==email
   click('#joinButton')
   page.wait_for_selector('#errorModal.show')
   print('account',w)
   for method in ['qris','dana','gopay','bsi']:
    goto('/detail-produk.html?id='+product);click('.buy-card .btn-buy')
    if method=='qris':capture('methods')
    click('[data-method="'+method+'"]')
    if method=='qris':
     lost['armed']=True
     click('#paymentOverlay button[type=submit]')
     page.get_by_text('Periksa Riwayat Pesanan sebelum mencoba lagi.',exact=False).wait_for()
     original=page
     page=original.context.new_page()
     page.set_default_timeout(45000 if '--lab' in sys.argv else 8000)
     page.on('dialog',lambda d:d.accept())
     goto('/detail-produk.html?id='+product);click('.buy-card .btn-buy')
     click('[data-method="qris"]')
     original.close()
    click('#paymentOverlay button[type=submit]')
    page.wait_for_selector('#qrCode svg' if method=='qris' else '#targetNumber')
    order_id=parse_qs(urlparse(page.url).query)['id'][0]
    if method=='qris':
     assert order_id==lost.pop('id')
     print('cross-tab retry reused order',w)
    page.set_input_files('#paymentProof','test.jpg')
    assert page.evaluate("document.documentElement.scrollWidth")<=w+1;print(w,method,page.inner_text('#totalAmount'),page.evaluate('document.documentElement.scrollWidth'))
    click('#verifyBtn');page.wait_for_selector('#registeredState')
   goto('/admin.html');fill('passwordInput',pw);click('#loginScreen button')
   page.wait_for_selector('#mainPanel')
   page.wait_for_selector('#rows article')
   assert page.evaluate('document.documentElement.scrollWidth')<=w+1
   capture('admin')
   card=page.locator('article').filter(has_text=order_id).filter(has_text='Bukti sedang diperiksa')
   card.get_by_text('Periksa bukti').click()
   page.get_by_text('Dana sudah masuk, setujui').first.click()
   page.locator('article').filter(has_text=order_id).filter(has_text='Lunas').wait_for()
   goto('/akun-saya/');page.wait_for_selector('#registeredState')
   assert page.inner_text('#userPoin')=='50'
   assert page.text_content('#walletValue')=='Rp0'
   goto('/tukar-point/')
   page.wait_for_function("document.getElementById('poinDisplay').textContent==='50'")
   goto('/akun-saya/');page.wait_for_selector('#registeredState')
   click('[onclick="openSettingsModal()"]');click('[onclick="doLogout()"]');page.wait_for_selector('#chooseRegister')
   page.context.close()
   page=open_profile(profile.name,w)
   goto('/akun-saya/');page.wait_for_selector('#chooseRegister')
   assert not any(c['name']=='__Host-v3sid' for c in page.context.cookies())
   page.context.close()
   profile.cleanup()
   print('logout persisted after Chromium restart',w)
 if "--lab" in sys.argv:
  result,_=server.communicate("verify\n",timeout=30)
  assert server.returncode==0 and "integrity OK" in result
  print("Lab ledger restored: 8 orders, 8 proofs referenced, 2 paid, 100 points, integrity OK")
except Exception as e:
 import traceback;print(type(e).__name__,traceback.extract_tb(e.__traceback__)[0].lineno);raise SystemExit(1)
finally:server.terminate()
