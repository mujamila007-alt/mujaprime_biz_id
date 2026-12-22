// Prepare multipart Worker modules without publishing or copying credentials.
import {readFileSync} from 'node:fs'
import {createRequire} from 'node:module'
import {dirname,posix,join} from 'node:path'
const root=dirname(createRequire(import.meta.url).resolve('jose/package.json'))
if(JSON.parse(readFileSync(join(root,'package.json'))).version!=='4.15.9')throw Error('Unexpected dependency')
const files={}
function add(name){
 if(Object.hasOwn(files,name))return
 if(name.startsWith('../')||name.startsWith('/'))throw Error('Path')
 let src=name.startsWith('jose/')?readFileSync(join(root,'dist/browser',name.slice(5)),'utf8'):readFileSync(new URL(name,import.meta.url),'utf8')
 if(name==='edge-entry.mjs')src=src.replace("import {jwtVerify,createRemoteJWKSet} from 'jose'", "import {jwtVerify} from './jose/jwt/verify.js'\nimport {createRemoteJWKSet} from './jose/jwks/remote.js'")
 files[name]=src
 for(const [,p] of src.matchAll(/(?:from\s*|import\s*\()['"](\.\.?\/[^'"]+)['"]/g))add(posix.join(posix.dirname(name),p))
}
add('edge-entry.mjs')
files['edge-entry.mjs']='/*'+readFileSync(join(root,'LICENSE.md'),'utf8')+'*/\n'+files['edge-entry.mjs']
process.stdout.write(JSON.stringify(files))
