// Administrative migration utility, never an HTTP handler. Only accept a reviewed
// inventory of active public storefront images and compare every source digest.
import {createHash} from 'node:crypto'
const digest=b=>createHash('sha256').update(b).digest('hex')
const mime={png:'image/png',jpg:'image/jpeg',webp:'image/webp',avif:'image/avif'}
const maxBytes=8*1024*1024
function ensure(ok){if(!ok)throw Error('Unverified public image')}
function decode(value){
  ensure(typeof value==='string'&&value.length<=Math.ceil(maxBytes/3)*4+40)
  const m=/^data:image\/(png|webp|jpeg|avif);base64,([A-Za-z0-9+/]+={0,2})$/.exec(value)
  ensure(m)
  const bytes=Buffer.from(m[2],'base64'),ext=m[1]==='jpeg'?'jpg':m[1]
  ensure(bytes.length>=12&&bytes.length<=maxBytes&&bytes.toString('base64')===m[2])
  const signatures={
    png:bytes.subarray(0,8).toString('hex')==='89504e470d0a1a0a',
    jpg:bytes.subarray(0,3).toString('hex')==='ffd8ff',
    webp:bytes.subarray(0,4).toString()==='RIFF'&&bytes.subarray(8,12).toString()==='WEBP',
    avif:bytes.subarray(4,12).toString()==='ftypavif'
  }
  ensure(signatures[ext])
  return {bytes,ext}
}
export async function migrateMedia({inventory,legacy,publicBucket,inline=new Map(),apply=false}){
  ensure(inventory instanceof Map&&inventory.size>0&&inventory.size<=500)
  const paths=new Map(),pending=new Map()
  for(const [path,expected] of inventory){
    ensure(/^(products|collection_items)\/[-\w]{1,128}$/.test(path)&&/^[0-9a-f]{64}$/.test(expected))
    const entry=await legacy.get('catalog/'+path+'.json')
    if(entry)ensure(entry.size<=maxBytes*1.5)
    const data=entry?(await entry.json()).imageUrl:inline.get(path)
    const {bytes,ext}=decode(data)
    ensure(digest(bytes)===expected)
    const filename=expected+'.'+ext
    paths.set(path,filename)
    pending.set(filename,{bytes,type:mime[ext]})
    ensure(Array.from(pending.values()).reduce((n,x)=>n+x.bytes.length,0)<=64*1024*1024)
  }
  if(!apply)return {sourceCount:paths.size,uniqueImages:pending.size}
  for(const [filename,{bytes,type}] of pending){
    const key='products/'+filename
    let existing=await publicBucket.get(key)
    if(!existing){
      await publicBucket.put(key,bytes,{onlyIf:{etagDoesNotMatch:'*'},httpMetadata:{contentType:type}})
      existing=await publicBucket.get(key)
    }
    ensure(existing?.httpMetadata?.contentType===type&&existing.size===bytes.length)
    ensure(digest(Buffer.from(await existing.arrayBuffer()))===filename.split('.')[0])
  }
  return paths
}
