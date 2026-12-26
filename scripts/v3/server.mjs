import {env,transport} from '../../tests/v3-fixture.mjs';
import {onRequest} from '../../functions/api/v3.js';
import {onRequest as login} from '../../functions/api/auth/login.js';
import {onRequest as logout} from '../../functions/api/auth/logout.js';
import http from 'node:http';
let product='p';
if(process.argv.includes('--lab')){
 const {configureLab}=await import('./turso-lab.mjs');
 product=await configureLab(env);
}else global.fetch=transport;
http.createServer(async(req,res)=>{
 let body='';for await(const c of req)body+=c;
 const request=new Request('https://www.mujaprime.biz.id'+req.url,{method:'POST',headers:req.headers,body});
 const fn=req.url.endsWith('login')?login:req.url.endsWith('logout')?logout:onRequest;
 const reply=await fn({request,env});res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(await reply.text());
}).listen(8176,'127.0.0.1',()=>{
 // One-time synthetic admin password is read only by the parent test process.
 if(!process.send && process.stdout.isTTY)throw Error('Use scripts/v3/browser.py');
 process.stdout.write(JSON.stringify([env.ADMIN_PASSWORD,product])+'\n');
});

if(process.argv.includes('--lab'))process.stdin.once('data',async signal=>{
 if(signal.toString().trim()!=='verify')process.exit(1);
 try{
  const {verifyLedger}=await import('./turso-lab.mjs');
  await verifyLedger(env,product);
  process.exitCode=0;
 }catch{console.error('Lab ledger restore failed');process.exitCode=1}
 process.stdout.write('',()=>process.exit(process.exitCode));
});
