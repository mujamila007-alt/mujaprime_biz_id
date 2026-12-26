// Requires separate reviewed D1 migration. No runtime schema creation.
// Use only Cloudflare-provided CF-Connecting-IP, never client forwarded headers.
export async function consumeLoginAttempt(db,env,request,now=Date.now(),scope="login"){
 try{
 const ip=request.headers.get("CF-Connecting-IP");
 if(!ip||ip.length>45||! /^[0-9a-fA-F:.]+$/.test(ip)||typeof env.AUTH_SECRET!=="string"||env.AUTH_SECRET.length<24)return false;
 const enc=new TextEncoder(),key=await crypto.subtle.importKey("raw",enc.encode(env.AUTH_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,enc.encode(scope+"-ip-v1:"+ip))),v=>v.toString(16).padStart(2,"0")).join("");
 const window=Math.floor(now/60000);
 const row=await db.prepare("INSERT INTO muja_login_rate(ip_key,window_id,attempts) VALUES(?,?,1) ON CONFLICT(ip_key) DO UPDATE SET window_id=excluded.window_id,attempts=CASE WHEN muja_login_rate.window_id=excluded.window_id THEN muja_login_rate.attempts+1 ELSE 1 END WHERE muja_login_rate.window_id<excluded.window_id OR (muja_login_rate.window_id=excluded.window_id AND muja_login_rate.attempts<5) RETURNING attempts").bind(digest,window).first();
 return !!row&&row.attempts<=5;
 }catch{return false;}
}

// Invoke from authenticated maintenance only; never on public request path.
export async function cleanupExpiredLoginLimits(db,now=Date.now()){
 if(!Number.isSafeInteger(now)||now<86400000)throw Error("Invalid time");
 return db.prepare("DELETE FROM muja_login_rate WHERE ip_key IN (SELECT ip_key FROM muja_login_rate WHERE window_id<? ORDER BY window_id LIMIT 500)").bind(Math.floor(now/60000)-1440).run();
}

// Distinct shop budget. Other scopes retain the original five attempts/minute.
export async function consumeGlobalLoginAttempt(db,now=Date.now(),scope="login"){
 try{const limit=scope==='shop'?60:5;const window=Math.floor(now/60000);const row=await db.prepare("INSERT INTO muja_login_rate(ip_key,window_id,attempts) VALUES(?,?,1) ON CONFLICT(ip_key) DO UPDATE SET window_id=excluded.window_id,attempts=CASE WHEN muja_login_rate.window_id=excluded.window_id THEN muja_login_rate.attempts+1 ELSE 1 END WHERE muja_login_rate.window_id<excluded.window_id OR (muja_login_rate.window_id=excluded.window_id AND muja_login_rate.attempts<?) RETURNING attempts").bind(scope==="reset"?"reset-global-v1":scope==="shop"?"shop-global-v1":"global-v1",window,limit).first();return !!row&&row.attempts<=limit;}catch{return false;}
}
