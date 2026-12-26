from playwright.sync_api import sync_playwright
from urllib.parse import urlparse
from pathlib import Path
import shutil
host='https://www.mujaprime.biz.id'
def product(i,t='direct',parent=None,n=0):
 return dict(id=i,name=i,productType=t,kind=t,parent=parent,order=n,price=3000,oldPrice=5000,stock=10,active=1,groupName='Produk',metadataEditable=True,sold=2,poinReward=100)
products=[product('TIM','collection'),product('Single')]+[product('P'+str(i),'direct','TIM',i) for i in (4,3,2,1)]
writes=[]
def serve(route):
 r=route.request
 if not r.url.startswith(host+'/'):return route.abort()
 path=urlparse(r.url).path
 if path in ['/api/recovery-catalog','/api/recovery-products-admin']:
  return route.fulfill(json=dict(ok=True,products=products,checkoutEnabled=False,writeEnabled=True))
 if path=='/api/recovery-product-metadata':
  writes.append(r.post_data_json)
  return route.fulfill(json={'ok':True})
 if path.startswith('/api/recovery-image'):return route.fulfill(path='muja-mark.webp')
 if path=='/api/auth/session':return route.fulfill(json=dict(authenticated=True))
 if path.startswith('/api/'):return route.fulfill(json={'ok':True,'authenticated':False})
 f=Path('.'+path+('index.html' if path.endswith('/') else ''))
 if f.is_file():return route.fulfill(path=str(f))
 route.abort()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=shutil.which('google-chrome'),args=['--no-sandbox'])
 page=b.new_page(service_workers='block',viewport={'width':1140,'height':960})
 page.set_default_timeout(6000)
 page.route('**/*',serve)
 page.on('pageerror',lambda e:print('JS error',str(e)[:125]))
 for path,w in [('/',1140),('/semua-produk/',375)]:
  page.set_viewport_size({'width':w,'height':940})
  page.goto(host+path)
  a=page.locator('a[href="/list-produk.html?group=TIM"]')
  a.wait_for()
  assert page.locator('a[href="/detail-produk.html?id=Single"]').count()
  assert not page.locator('a[href="/detail-produk.html?id=P1"]').count()
  a.first.evaluate('el=>el.click()')
  page.wait_for_url('**/list-produk.html?group=TIM')
  cards=page.locator('#itemGrid .product-card')
  cards.first.wait_for()
  assert page.locator('.collection-hero').evaluate('e=>getComputedStyle(e).textAlign')=='center'
  assert page.locator('#itemGrid').evaluate("e=>getComputedStyle(e).gridTemplateColumns.split(' ').length")==(4 if w>768 else 2)
  page.wait_for_timeout(500)
  page.screenshot(path=f'list-{w}.jpg')
  assert cards.count()==4 and page.inner_text('#countNumber')=='4'
  assert page.locator('#itemGrid .product-link').first.get_attribute('href').endswith('id=P1')
  assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
  print('collection OK',w)
 page.set_viewport_size({'width':1320,'height':920})
 page.goto(host+'/admin.html')
 page.locator('[data-tab=products]').first.click()
 page.locator('#mpProductList tbody tr').first.wait_for()
 table=page.locator('#mpProductList')
 assert table.locator('tbody tr').count()==6
 assert table.locator('tbody tr[hidden]').count()==4
 page.locator('#productsTab').screenshot(path='list-admin.jpg')
 table.locator('button[aria-expanded]').click()
 assert not table.locator('tr[hidden]').count()
 table.locator('tbody tr').first.locator('button').last.click()
 assert page.input_value('#productType')=='collection'
 page.select_option('#productType','direct',force=True)
 page.evaluate("document.querySelector('#productForm').dispatchEvent(new Event('submit',{cancelable:true}))")
 page.wait_for_function("!document.getElementById('productModal').classList.contains('active')")
 page.wait_for_load_state('networkidle')
 print(writes)
 assert writes==[dict(id='TIM',patch=dict(productType='direct'))]
 print('admin OK')
