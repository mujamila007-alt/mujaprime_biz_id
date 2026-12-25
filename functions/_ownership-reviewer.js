import {verifyGoogleIdentity} from "./_legacy-google-token.js";
// Separate OAuth audience; no shared admin cookie accepted.
export async function verifyOwnershipReviewer(env,credential,nonce){
 try{
 if(env.OWNERSHIP_RECOVERY_ENABLED!=="true"||!env.OWNERSHIP_REVIEWER_CLIENT_ID||env.OWNERSHIP_REVIEWER_CLIENT_ID===env.GOOGLE_CLIENT_ID||typeof nonce!=="string"||! /^[A-Za-z0-9_-]{43}$/.test(nonce))return null;
 const allowed=JSON.parse(env.OWNERSHIP_REVIEWER_SUBJECTS||"[]");
 if(!Array.isArray(allowed)||allowed.length<2||new Set(allowed).size!==allowed.length||!allowed.every(s=>typeof s==="string"&&s.length>0&&s.length<=255&&s===s.trim()&&!/[\s\x00-\x1f\x7f]/.test(s)))return null;
 const identity=await verifyGoogleIdentity({...env,GOOGLE_CLIENT_ID:env.OWNERSHIP_REVIEWER_CLIENT_ID},credential,Math.floor(Date.now()/1000),nonce);
 return identity&&allowed.includes(identity.sub)?identity.sub:null;
 }catch{return null;}
}
