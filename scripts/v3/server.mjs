import {env,transport} from '../../tests/v3-fixture.mjs';
import {onRequest} from '../../functions/api/v3.js';
import {onRequest as login} from '../../functions/api/auth/login.js';
import {onRequest as logout} from '../../functions/api/auth/logout.js';
import http from 'node:http';
global.fetch=transport;
console.log(env.ADMIN_PASSWORD);
http.createServer(async(req,res)=>{
 let body='';for await(const c of req)body+=c;
 const request=new Request('https://www.mujaprime.biz.id'+req.url,{method:'POST',headers:req.headers,body});
 const fn=req.url.endsWith('login')?login:req.url.endsWith('logout')?logout:onRequest;
 const reply=await fn({request,env});res.writeHead(reply.status,Object.fromEntries(reply.headers));res.end(await reply.text());
}).listen(8176,'127.0.0.1');
