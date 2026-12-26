from playwright.sync_api import sync_playwright
from pathlib import Path
import subprocess,urllib.request,json,os,sys,uuid
from urllib.parse import urlparse,parse_qs
from PIL import Image
Image.new('RGB',(80,80),'navy').save('test.jpg')
server=subprocess.Popen(['node','scripts/v3/server.mjs']+(['--lab'] if '--lab' in sys.argv else []),stdout=subprocess.PIPE,text=True)
os.environ.pop('MP_V3_LAB_TOKEN',None)
pw,product=json.loads(server.stdout.readline())
host='https://www.mujaprime.biz.id'
def serve(route):
 r=route.request
 path=urlparse(r.url).path
 if not r.url.startswith(host+'/'):return route.abort()
 if path=='/api/recovery-catalog':return route.fulfill(json={'ok':True,'checkoutEnabled':False,'products':[dict(id=product,name='Produk Uji',price=10000,stock=8,category='Demo',kind='direct',poinReward=50)]})
 if path.startswith('/api/') and r.method=='POST':
  h={'origin':host,'cookie':r.all_headers().get('cookie',''),'content-type':'application/json'}
  try:res=urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8176'+path,data=r.post_data_buffer,headers=h))
  except urllib.error.HTTPError as e:res=e
  if res.status>=400:print(path,json.loads(r.post_data)['action'],res.status)
  return route.fulfill(status=res.status,body=res.read(),headers={k:v for k,v in res.headers.items() if k.lower() in ("content-type","set-cookie")})
 f=Path('.'+path+('index.html' if path.endswith('/') else ''))
 if f.is_file():return route.fulfill(path=str(f))
 route.fulfill(status=404,body='')
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(executable_path=os.environ.get('CHROME'),args=['--no-sandbox'])
  for w in [360,1366]:
   page=browser.new_page(service_workers="block",viewport={'width':w,'height':820})
   page.route('**/*',serve)
   page.set_default_timeout(45000 if '--lab' in sys.argv else 8000)
   page.on('pageerror',lambda e: print("Page error",type(e).__name__))
   page.on('dialog',lambda d:(print(d.type),d.accept()))
   goto=lambda u:page.goto(host+u)
   click=lambda i:page.locator(i).first.click()
   fill=lambda i,t:page.fill('#'+i,t)
   goto('/')
   goto('/akun-saya/')
   click('#chooseRegister')
   email=str(uuid.uuid4())+'@example.invalid'
   for k,v in [('regName','Nama Tes'),('regWa','08123456789'),('regEmail',email),('regPassword',pw),('regPasswordConfirm',pw)]:fill(k,v)
   click('#regBtn')
   click('dialog[open] button')
   fill('loginPassword',pw); click('#loginBtn')
   page.wait_for_selector('#registeredState')
   page.reload();page.wait_for_selector('#registeredState')
   click('[onclick="openSettingsModal()"]');click('[onclick*="openEditModal"]')
   fill('editName','Profil Tes');click('[onclick="saveEdit()"]')
   page.wait_for_function("document.getElementById('profileName')?.textContent==='Profil Tes'")
   print('account',w)
   for method in ['qris','dana','gopay','bsi']:
    goto('/detail-produk.html?id='+product);click('.buy-card .btn-buy')
    click('[data-method="'+method+'"]')
    click('#paymentOverlay button[type=submit]')
    page.wait_for_selector('#qrCode svg' if method=='qris' else '#targetNumber')
    order_id=parse_qs(urlparse(page.url).query)['id'][0]
    page.set_input_files('#paymentProof','test.jpg')
    assert page.evaluate("document.documentElement.scrollWidth")<=w+1;print(w,method,page.inner_text('#totalAmount'),page.evaluate('document.documentElement.scrollWidth'))
    click('#verifyBtn');page.wait_for_selector('#registeredState')
   goto('/admin.html');fill('passwordInput',pw);click('#loginScreen button')
   card=page.locator('article').filter(has_text=order_id).filter(has_text='Bukti sedang diperiksa')
   card.get_by_text('Periksa bukti').click()
   page.get_by_text('Dana sudah masuk, setujui').first.click()
   page.locator('article').filter(has_text=order_id).filter(has_text='Lunas').wait_for()
   goto('/akun-saya/');page.wait_for_selector('#registeredState')
   assert page.inner_text('#userPoin')=='50'
   click('[onclick="openSettingsModal()"]');click('[onclick="doLogout()"]');page.wait_for_selector('#chooseRegister')
   page.close()
except Exception as e:
 import traceback;print(type(e).__name__,traceback.extract_tb(e.__traceback__)[0].lineno);raise SystemExit(1)
finally:server.terminate()
