// Offline only. Read a verified MP-COLAB-1 archive without creating a plaintext file.
// password is supplied by the caller through a secure prompt, never via argv.
import {createDecipheriv,createHash,scryptSync} from 'node:crypto'
import {gunzipSync} from 'node:zlib'
import {DatabaseSync} from 'node:sqlite'
import {planCatalog} from './import-catalog.mjs'

const magic=Buffer.from('MP-COLAB-1')
const root='projects/shoppe-muja-prime/databases/(default)/documents/'
function requireValid(value){if(!value)throw Error('Invalid archive or manifest')}
export function planFromColab(blob,password,expected,images){
  const off=magic.length
  requireValid(Buffer.isBuffer(blob)&&blob.length>off+44&&blob.subarray(0,off).equals(magic))
  requireValid(typeof password==='string'&&Array.from(password).length>=16&&/^[a-f0-9]{64}$/.test(expected))
  const key=scryptSync(password,blob.subarray(off,off+16),32,{N:65536,r:8,p:1,maxmem:96*1024**2})
  const db=new DatabaseSync(':memory:')
  let bytes
  try{
    const aes=createDecipheriv('aes-256-gcm',key,blob.subarray(off+16,off+28))
    aes.setAAD(magic)
    aes.setAuthTag(blob.subarray(-16))
    const compressed=Buffer.concat([aes.update(blob.subarray(off+28,-16)),aes.final()])
    bytes=gunzipSync(compressed,{maxOutputLength:128*1024**2})
    requireValid(createHash('sha256').update(bytes).digest('hex')===expected)
    const s=JSON.parse(bytes)
    requireValid(s.project==='shoppe-muja-prime'&&Array.isArray(s.docs)&&s.docs.length<=1500&&Array.isArray(s.collections))
    db.exec('PRAGMA temp_store=MEMORY; CREATE TABLE documents(path TEXT PRIMARY KEY,raw TEXT NOT NULL); BEGIN')
    const put=db.prepare('INSERT INTO documents VALUES(?,?)')
    const counts=new Map()
    for(const doc of s.docs){
      requireValid(doc.name?.startsWith(root)&&doc.createTime&&doc.updateTime)
      const path=doc.name.slice(root.length),parts=path.split('/')
      requireValid(parts.length%2===0&&parts.every(p=>p&&p!=='.'&&p!=='..')&&s.collections.includes(parts[0]))
      if(parts.length===2)counts.set(parts[0],(counts.get(parts[0])||0)+1)
      if(['products','collection_items'].includes(parts[0]))put.run(path,JSON.stringify(doc))
    }
    db.exec('COMMIT')
    requireValid(['products','registrations','orders'].every(k=>counts.get(k)>0))
    return planCatalog(db,images)
  }finally{db.close();key.fill(0);bytes?.fill(0)}
}
