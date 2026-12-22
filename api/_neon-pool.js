// pg emits errors from *idle* clients on the pool, outside query try/catch.
// The driver removes those clients. Never retry a possibly committed write.
export function observePool(pool, role) {
  pool.on('error', () => console.warn('[neon] idle client disconnected', {role}));
  return pool;
}
