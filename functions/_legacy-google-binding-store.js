import {pilotAllows} from "./_legacy-pilot.js";
export async function readMigratedGoogleBinding(env,row){
 try{
 if(!env.DB||row?.status!=="active"||!pilotAllows(env,row.registration_id))return null;
 const result=await env.DB.prepare("SELECT binding FROM muja_legacy_google_binding WHERE registration_id=?").bind(row.registration_id).first();
 return typeof result?.binding==="string"&&/^[a-f0-9]{64}$/.test(result.binding)?result.binding:null;
 }catch{return null;}
}
