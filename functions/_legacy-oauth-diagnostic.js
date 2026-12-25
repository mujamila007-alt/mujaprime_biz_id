import {verifyGoogleIdentity} from "./_legacy-google-token.js";
import {readLegacyGoogleBinding} from "./_legacy-ownership.js";
import {matchesLegacyGoogleBinding} from "./_legacy-google-binding.js";
import {pilotAllows} from "./_legacy-pilot.js";
// Internal only. Caller must independently authenticate admin and consume a browser-bound nonce.
export async function inspectPilotGoogleBinding(env,credential,nonce){
 try{
 if(env.LEGACY_OAUTH_DIAGNOSTIC_ENABLED!=="true"||!env.DB||typeof nonce!=="string"||!/^[A-Za-z0-9_-]{43}$/.test(nonce))return false;
 const identity=await verifyGoogleIdentity(env,credential,Math.floor(Date.now()/1000),nonce);
 if(!identity)return false;
 const row=await env.DB.prepare("SELECT email,registration_id,password_hash,status FROM muja_member_auth WHERE email=? AND status='active'").bind(identity.email).first();
 if(!row||!pilotAllows(env,row.registration_id))return false;
 return matchesLegacyGoogleBinding(env,row,identity,await readLegacyGoogleBinding(env,row));
 }catch{return false;}
}
