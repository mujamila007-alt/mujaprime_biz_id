// Internal candidate only; no route integration or production secret changes.
export async function deriveReviewerProvenance(env,subject,nonce,now=Date.now()){
 const id=env.OWNERSHIP_PROVENANCE_KEY_ID;
 const secret=env.OWNERSHIP_PROVENANCE_HMAC_KEY;
 if(env.OWNERSHIP_REVIEWER_ENROLLMENT_ENABLED!=="true" || typeof id!=="string" || !/^[A-Za-z0-9_-]{1,32}$/.test(id) || typeof secret!=="string" || !/^[0-9a-f]{64}$/.test(secret) || secret===env.AUTH_SECRET || typeof subject!=="string" || !subject || typeof nonce!=="string" || !/^[A-Za-z0-9_-]{43}$/.test(nonce) || !env.OWNERSHIP_REVIEWER_CLIENT_ID || !Number.isSafeInteger(now) || now<=0)return null;
 const bytes=Uint8Array.from(secret.match(/../g),x=>parseInt(x,16));
 const key=await crypto.subtle.importKey("raw",bytes,{name:"HMAC",hash:"SHA-256"},false,["sign"]);
 const digest=async parts=>Array.from(new Uint8Array(await crypto.subtle.sign("HMAC",key,new TextEncoder().encode(JSON.stringify(parts))))).map(x=>x.toString(16).padStart(2,"0")).join("");
 return {version:2,keyId:id,source:"google-oidc",subjectDigest:await digest(["reviewer-subject-v2",id,env.OWNERSHIP_REVIEWER_CLIENT_ID,subject]),nonceDigest:await digest(["reviewer-proof-v2",id,nonce]),verifiedAt:now};
}
