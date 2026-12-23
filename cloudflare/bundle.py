from pathlib import Path
import re,json
def read(p):
 return (Path('..')/p if p.startswith(('scripts/','api/')) else Path(p)).read_text()
def module(name):
 s=re.sub(r"^import [^;]+;\n?",'',read("api/"+name+".js"),flags=re.M)
 return s
def wrap(name,s):
 fields=re.findall(r'^export (?:async )?function (\w+)',s,re.M)
 if 'export default' in s:fields.append('handler')
 return 'const '+name+'=(()=>{\n'+s.replace('export default ','').replace('export ','')+'\nreturn {'+','.join(fields)+'};})();\n'+('const {'+','.join(x for x in fields if x!='handler')+'}='+name+';\n' if fields!=['handler'] else '')
s="""import crypto,{createHmac} from 'node:crypto';
import {promisify} from 'node:util';
import {Buffer} from 'node:buffer';
"""+read('rest.mjs')+'\n'
for n,p in [('authService','member-auth'),('imageService','image-store')]:
 js=read('scripts/cloudflare-'+p+'.mjs').replace('export default','return')
 s+='const '+n+'=(()=>{const crypto=globalThis.crypto;'+js+'})();\n'
s+=read('bridge.mjs')
s+=wrap('sessions',module('_auth'))
s+=wrap('members',module('_member-auth').replace('const scrypt = promisify(crypto.scrypt);','const scrypt = (...args)=>promisify(crypto.scrypt)(...args);').replace("Boolean(process.env.D1_MEMBER_AUTH_URL&&process.env.D1_MEMBER_AUTH_TOKEN)","Boolean(env.DB)"))
s+=wrap('images',module('_r2-images').replace("Boolean(process.env.R2_IMAGE_STORE_URL&&process.env.R2_IMAGE_STORE_TOKEN)","Boolean(env.IMAGES)"))
s+=wrap('gAuth',module('_google-member').replace('new OAuth2Client()','googleVerifier'))
s+=wrap('shop',module('_store'))
s+=wrap('recovery',module('_catalog-recovery'))
s+=wrap('diagnostics',module('_firebase-diagnostics'))
for name,path in [('dbApi','db'),('login','auth/login'),('logout','auth/logout'),('session','auth/session'),('health','health'),('ai','ai')]:
 s+=wrap(name,module(path))
s+=read('routes.mjs')
Path('cloudflare.mjs').write_text(s+read('entry.mjs'))
