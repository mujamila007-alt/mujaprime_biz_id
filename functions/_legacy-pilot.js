// Internal policy only; not wired to public routes.
export function pilotAllows(env,id){
 return env.LEGACY_RECOVERY_ENABLED==="true" &&
 env.LEGACY_PILOT_ENABLED==="true" &&
 typeof id==="string" && /^[A-Za-z0-9_-]{1,220}$/.test(id) &&
 typeof env.LEGACY_PILOT_REGISTRATION_ID==="string" &&
 id===env.LEGACY_PILOT_REGISTRATION_ID;
}
