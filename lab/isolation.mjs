export function stageURL(env){
 if(env.VERCEL_ENV!=='preview'||env.VERCEL_GIT_COMMIT_REF!=='staging/turso-resilience-20261221'||
    !env.MP_STAGING_PROJECT_ID||env.VERCEL_PROJECT_ID!==env.MP_STAGING_PROJECT_ID)throw Error('disabled')
 const raw=env.MP_TEST_TURSO_URL
 const host='mujaprime-staging-mujamila.aws-ap-southeast-1.turso.io'
 if(!['libsql://','https://'].some(prefix=>raw===prefix+host||raw===prefix+host+'/'))throw Error('host')
 return new URL('https://'+host)
}
