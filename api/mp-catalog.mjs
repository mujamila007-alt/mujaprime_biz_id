import {catalog,read} from '../lab/catalog.mjs'
const get=catalog(read,[])
export default async function handler(req,res){
 if(req.method!=='GET')return res.status(405).end()
 const result=await get()
 res.setHeader('Cache-Control',result.mode==='snapshot'?'no-store':'public, max-age=0, s-maxage=300, stale-while-revalidate=30')
 return res.json({...result,checkout:false})
}
