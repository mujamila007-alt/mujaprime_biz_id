// Bounded aggregate diagnostic only: no identity, token, IP or session data.
export async function recordGoogleStage(db,stage){
 if(!db||typeof stage!=="string"||!/^[A-Za-z_]{1,64}$/.test(stage))return;
 try{await db.prepare("INSERT INTO muja_google_runtime_stage (slot,stage,observed_at) VALUES (1,?,?) ON CONFLICT(slot) DO UPDATE SET stage=excluded.stage,observed_at=excluded.observed_at").bind(stage,Date.now()).run();}catch{}
}
export async function readGoogleStage(db){
 try{return await db.prepare("SELECT stage,observed_at FROM muja_google_runtime_stage WHERE slot=1").first()||null;}catch{return null;}
}
