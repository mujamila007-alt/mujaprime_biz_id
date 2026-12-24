export function onRequest({request,env}){
 const headers={"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"};
 const project=env.MP_FIREBASE_AUTH_PROJECT_ID,key=env.MP_FIREBASE_WEB_API_KEY;
 const ok=project==="shoppe-muja-prime"&&typeof key==="string"&&/^AIza[A-Za-z0-9_-]{35}$/.test(key);
 return Response.json(request.method==="GET"&&ok?{ok:true,projectId:project,authDomain:project+".firebaseapp.com",apiKey:key,checkoutEnabled:false}:{ok:false,code:request.method==="GET"?"WEB_AUTH_CONFIG_REQUIRED":"METHOD_NOT_ALLOWED",checkoutEnabled:false},{headers,status:request.method!=="GET"?405:ok?200:503});
}
