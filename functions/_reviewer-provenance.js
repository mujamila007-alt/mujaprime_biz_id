import {deriveReviewerProvenance} from "./_reviewer-provenance-key.js";
// Internal evidence only. No route, authorization or automatic schema migration.
export async function storeReviewerProvenance(env,proof){
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true"||!env.DB)return false;
 const p=proof?.provenance;
 if(!p||p.version!==1||p.source!=="google-oidc"||typeof p.subjectDigest!=="string"||typeof p.nonceDigest!=="string"||!/^[0-9a-f]{64}$/.test(p.subjectDigest)||!/^[0-9a-f]{64}$/.test(p.nonceDigest)||!Number.isSafeInteger(p.verifiedAt)||p.verifiedAt<=0||Math.abs(Date.now()-p.verifiedAt)>300000)return false;
 try{
 const row=await env.DB.prepare("INSERT INTO muja_reviewer_provenance (nonce_digest,subject_digest,version,source,verified_at) VALUES (?,?,?,?,?) ON CONFLICT(nonce_digest) DO NOTHING RETURNING nonce_digest").bind(p.nonceDigest,p.subjectDigest,p.version,p.source,p.verifiedAt).first();
 return row?.nonce_digest===p.nonceDigest;
 }catch{return false;}
}

// V2: internal verified proof path only. No schema creation or fallback.
export async function persistVerifiedReviewerV2(env,subject,nonce,browser){
 try{
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true"||!env.DB||typeof browser!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(browser))return false;
 const p=await deriveReviewerProvenance(env,subject,nonce);
 if(!p)return false;
 const digest=async s=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))).map(x=>x.toString(16).padStart(2,"0")).join("");
 const n=await digest(nonce),b=await digest(browser);
 const row=await env.DB.prepare("INSERT INTO muja_reviewer_provenance_v2 (nonce_hash,browser_hash,key_id,nonce_digest,subject_digest,verified_at) VALUES (?,?,?,?,?,?) RETURNING nonce_hash").bind(n,b,p.keyId,p.nonceDigest,p.subjectDigest,p.verifiedAt).first();
 return row?.nonce_hash===n;
 }catch{return false;}
}
