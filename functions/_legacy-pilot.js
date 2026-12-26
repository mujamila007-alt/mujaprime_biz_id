// Internal policy only; not wired to public routes.
export function pilotAllows(env,id){
 return env.LEGACY_RECOVERY_ENABLED==="true" &&
 env.LEGACY_PILOT_ENABLED==="true" &&
 typeof id==="string" && /^[A-Za-z0-9_-]{1,220}$/.test(id) &&
 typeof env.LEGACY_PILOT_REGISTRATION_ID==="string" &&
 id===env.LEGACY_PILOT_REGISTRATION_ID;
}

// Separate from permission to bind Google, reset a password or enroll.
export function memberLoginAllowed(env,id){
 return pilotAllows(env,id)||(
  env.LEGACY_VERIFIED_LOGIN_ENABLED==='true'&&env.LEGACY_RECOVERY_ENABLED==='true'&&
  env.LEGACY_PILOT_ENABLED==='true'&&typeof id==='string'&&/^[A-Za-z0-9_-]{1,220}$/.test(id)
 );
}
