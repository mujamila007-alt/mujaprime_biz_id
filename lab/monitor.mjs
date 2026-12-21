import {read} from './catalog.mjs'
let cached,task
export function severity(percent){
 if(!Number.isFinite(percent)||percent<0)return 'Data belum tersedia'
 return percent>=100?'Fallback':percent>=95?'Prioritas layanan penting':percent>=90?'Kritis':percent>=80?'Penghematan':percent>=60?'Peringatan':'Normal'
}
export async function monitor(){
 if(cached&&Date.now()-cached.time<300000)return cached
 if(!task)task=(async()=>{
 const time=Date.now()
 let status='Data belum tersedia',latency=null
 if(process.env.VERCEL_ENV==='preview'&&process.env.MP_TEST_TURSO_TOKEN){
 try{await read();status='Terhubung';latency=Date.now()-time}catch{status='Koneksi gagal'}
 }
 return cached={time,status,latency}
 })().finally(()=>{task=null})
 return task
}
