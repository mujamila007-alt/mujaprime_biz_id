import {test} from 'node:test'
import assert from 'node:assert/strict'
import {execFileSync} from 'node:child_process'
import {planFromColab} from '../operations/colab-catalog.mjs'

test('Python encrypted archive maps to Turso plan only with correct digest and complete image manifest',()=>{
 const fixture=execFileSync('python3',['-c',`
from operations import colab_backup as b
fields = {'name':{'stringValue':'Sample'},'price':{'integerValue':'25'},'stock':{'integerValue':'3'},'productType':{'stringValue':'direct'},'status':{'stringValue':'active'}}
docs = [dict(name=b.ROOT+'/'+k+'/x',updateTime='2026-01-01T00:00:00Z',createTime='2026-01-01T00:00:00Z',fields=fields if k=='products' else {}) for k in b.REQUIRED]
data=b.encode(dict(project=b.PROJECT,collections=b.REQUIRED,docs=docs))
print(b.hashlib.sha256(data).hexdigest(),b.encrypt(data,'synthetic-only-2026').hex())
`],{encoding:'utf8'})
 const [sum,hex]=fixture.trim().split(' ')
 const archive=Buffer.from(hex,'hex')
 const run=(s,images)=>planFromColab(archive,'synthetic-only-2026',s,images)
 const images=new Map([['products/x','a'.repeat(64)+'.webp']])
 const plan=run(sum,images)
 assert.equal(plan.products.size,1)
 assert.deepEqual([plan.products.get('x').price,plan.products.get('x').stock],[25,3])
 assert.throws(()=>run('0'.repeat(64),images),/Invalid archive/)
 assert.throws(()=>run(sum,new Map()),/Catalog mapping/)
 archive[archive.length-1]^=1
 assert.throws(()=>run(sum,images))
})
