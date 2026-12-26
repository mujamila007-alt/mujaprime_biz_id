export default {async fetch(request,env){
 const p=new URL(request.url).pathname
 if(p==='/admin'||p==='/admin.html')return Response.redirect(new URL('/admin/',request.url),302)
 try{
 if(p.startsWith('/media/'))return await media(request,env.CLEAN_DB,p.slice(7))
 if(p==='/api/banners')return await banners(env.CLEAN_DB)
 if(p==='/api/catalog')return await catalog({request,env})
 if(['/api/admin-products','/api/admin-panel'].includes(p))return await manage(request,env.CLEAN_DB)
 if(['/api/login','/api/register','/api/logout','/api/account'].includes(p))return await account(request,env.CLEAN_DB,p)
 if(p.startsWith('/api/'))return reply({},404)
 if(!['GET','HEAD'].includes(request.method))return reply({},405)
 const headers={'Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; img-src 'self' https: data:; style-src 'unsafe-inline' https://fonts.googleapis.com; font-src https://fonts.gstatic.com; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",'Content-Type':p==='/app.js'?'application/javascript; charset=utf-8':'text/html; charset=utf-8'}
 if(p==='/app.js')return new Response(js,{headers})
 if(!['/','/akun-saya/','/daftar/','/admin/', '/semua-produk/'].includes(p))return Response.redirect(new URL('/',request.url),302)
 return new Response(html,{headers})
 }catch{return reply({error:'Layanan tidak tersedia.'},503)}
}}
