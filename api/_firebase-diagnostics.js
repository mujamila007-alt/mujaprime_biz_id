import { getFirebaseBackendInfo, getFirestoreForBackend } from './_firebase.js';
import { isQuotaExceeded } from './_firebase-auto.js';

// Read only: never writes probe documents, changes routing, or invokes failback.
export async function probeFirebaseBackend(backend) {
  let projectId = null;
  try {
    projectId = getFirebaseBackendInfo(backend).projectId;
    await getFirestoreForBackend(backend).collection('settings').limit(1).get();
    return { backend, projectId, reachable:true, code:null };
  } catch (error) {
    return { backend, projectId, reachable:false, code:isQuotaExceeded(error)?'RESOURCE_EXHAUSTED':String(error?.code || error?.name || 'UNKNOWN').slice(0,100) };
  }
}
export async function probeFirebaseBackends() {
  const [primary, temporary] = await Promise.all(['primary','temporary'].map(probeFirebaseBackend));
  return { primary, temporary };
}
