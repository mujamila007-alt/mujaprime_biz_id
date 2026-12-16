// Recovery reads never establish an authoritative backend or grant write access.
const CATALOG_COLLECTIONS = new Set(['products', 'collection_items', 'sections']);
export function isPublicCatalogRead(payload, isAdmin = false) {
  return (!isAdmin || payload?.publicCatalog === true) && ['getDoc', 'query'].includes(payload?.action) && CATALOG_COLLECTIONS.has(payload?.collection);
}
export function isNeonUnavailable(error) {
  const code = String(error?.code || '').toUpperCase();
  return code === '53000' || code === '53300' || code.startsWith('08') ||
    ['57P01', '57P02', '57P03', 'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EAI_AGAIN'].includes(code) ||
    /your account or project has exceeded the quota/i.test(String(error?.message || ''));
}
// A recovery snapshot can be empty because replication was incomplete, not
// because the store has no products. During control outages only, try the other
// Firestore if the first snapshot is empty/unreachable. Never promote either.
export function isFirestoreReadUnavailable(error, isFirestoreQuota) {
  const code = String(error?.code || '').toUpperCase().replace(/-/g, '_');
  return isFirestoreQuota(error) || ['4','14','DEADLINE_EXCEEDED','UNAVAILABLE','ECONNRESET','ETIMEDOUT','ECONNREFUSED'].includes(code);
}
function emptySnapshot(result) {
  return result?.status === 200 && (Array.isArray(result.body?.docs) ? result.body.docs.length === 0 : result.body?.doc?.exists === false);
}
async function readWhenControlUnavailable(read, isFirestoreQuota) {
  const recovery = () => ({ reason:'control_unavailable' });
  let temporary;
  try { temporary = await read('temporary', recovery()); }
  catch (error) {
    if (!isFirestoreReadUnavailable(error,isFirestoreQuota)) throw error;
    return read('primary', recovery());
  }
  if (!emptySnapshot(temporary)) return temporary;
  try {
    const primary = await read('primary', recovery());
    if (!emptySnapshot(primary)) return primary;
  } catch (error) {
    if (!isFirestoreReadUnavailable(error,isFirestoreQuota)) throw error;
  }
  return temporary;
}
// All callbacks are reads. On normal successful routing, use persisted state.
// If it cannot be read (e.g. Neon SQLSTATE 53000), use a labeled, potentially
// stale read-only catalog from the configured replica; never guess the write owner.
export async function readPublicCatalog({payload, resolveState, read, isFirestoreQuota, switchOnQuota, getState, onRecovery}) {
  if (!isPublicCatalogRead(payload)) throw new Error('Recovery only accepts public catalog reads.');
  let state;
  try { state = await resolveState(); }
  catch (error) {
    if (!isNeonUnavailable(error)) throw error;
    onRecovery?.('control_unavailable');
    return readWhenControlUnavailable(read, isFirestoreQuota);
  }
  try { return await read(state.activeBackend, {}); }
  catch (error) {
    if (state.activeBackend !== 'primary' || !isFirestoreQuota(error) || state.syncInProgress) throw error;
    let changed = false;
    try {
      if (switchOnQuota) changed = await switchOnQuota();
      if (!changed && getState) {
        const current = await getState();
        if (current.syncInProgress) throw error;
        changed = current.activeBackend === 'temporary' && current.temporaryReady === true;
      }
    } catch (stateError) {
      if (!isNeonUnavailable(stateError)) throw stateError;
      onRecovery?.('control_unavailable');
      return read('temporary', { reason: 'control_unavailable' });
    }
    if (changed) return read('temporary', {});
    // A replica that is not ready cannot be promoted for transactions. Display
    // catalog only, visibly marked as unverified. Do not change persisted state.
    onRecovery?.('replica_unverified');
    return read('temporary', { reason: 'replica_unverified' });
  }
}

// Explicit primary/temporary modes already select exactly one backend. Public
// reads do not need an auth session or Neon control state, and image outages
// must not hide otherwise valid Firestore documents. Never switch or retry writes.
export async function readFixedPublicCatalog({payload,isAdmin=false,backend,read}) {
  if (!['primary','temporary'].includes(backend) || !isPublicCatalogRead(payload,isAdmin)) throw new Error('Invalid fixed catalog read');
  const recovery={};
  const result=await read(backend,recovery);
  if (result.status===200 && recovery.imagesUnavailable) {
    result.body.recovery={backend,readOnly:false,reason:'images_unavailable',imagesUnavailable:true};
  }
  return result;
}
