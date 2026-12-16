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
// All callbacks are reads. on normal successful routing, use the persisted state.
// If it cannot be read (e.g. Neon SQLSTATE 53000), use a labeled, potentially
// stale read-only catalog from the configured replica; never guess the write owner.
export async function readPublicCatalog({payload, resolveState, read, isFirestoreQuota, switchOnQuota, getState, onRecovery}) {
  if (!isPublicCatalogRead(payload)) throw new Error('Recovery only accepts public catalog reads.');
  let state;
  try { state = await resolveState(); }
  catch (error) {
    if (!isNeonUnavailable(error)) throw error;
    onRecovery?.('control_unavailable');
    return read('temporary', { reason: 'control_unavailable' });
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
