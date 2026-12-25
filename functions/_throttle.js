// 5 requests per minute per scope and IP, reusing the reviewed muja_login_rate table.
// Returns false only when the limit is reached; storage problems do not lock users out.
export async function throttle(env,request,scope,now=Date.now()){
 try{
 const ip=request.headers.get("CF-Connecting-IP");
 if(!env.DB||!ip||typeof env.AUTH_SECRET!=="string")return true;
 const enc=new TextEncoder(),key=await crypto.subtle.importKey("raw",enc.encode(env.AUTH_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode("throttle-v1:"+scope+":"+ip))),v=>v.toString(16).padStart(2,"0")).join("");
 const row=await env.DB.prepare("INSERT INTO muja_login_rate(ip_key,window_id,attempts) VALUES(?,?,1) ON CONFLICT(ip_key) DO UPDATE SET window_id=excluded.window_id,attempts=CASE WHEN muja_login_rate.window_id=excluded.window_id THEN muja_login_rate.attempts+1 ELSE 1 END WHERE muja_login_rate.window_id<excluded.window_id OR (muja_login_rate.window_id=excluded.window_id AND muja_login_rate.attempts<5) RETURNING attempts").bind(scope+":"+digest,Math.floor(now/60000)).first();
 return !!row;
 }catch{return true;}
}
