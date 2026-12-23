// Offline contract prototype, not imported by the deployed Worker.
// Accept only fully materialized JSON documents. Never interpret missing image fields as removals.
export function writePlan(ops) {
  if (!Array.isArray(ops) || !ops.length || ops.length > 500) throw Error('size');
  const seen = new Set();
  const items = ops.map(op => {
    if (!['add','set','update'].includes(op.type) || op.merge ||
        !['products','orders'].includes(op.collection) ||
        typeof op.id !== 'string' || !/^[A-Za-z0-9_.:@+-]{1,220}$/.test(op.id) ||
        !Number.isSafeInteger(op.expectedVersion) || op.expectedVersion < 0 ||
        (op.type === 'add' && op.expectedVersion !== 0) ||
        (op.type === 'update' && op.expectedVersion === 0) ||
        !op.data || Object.getPrototypeOf(op.data) !== Object.prototype) throw Error('invalid');
    const key = op.collection + '/' + op.id;
    if (seen.has(key)) throw Error('duplicate');
    seen.add(key);
    return {c:op.collection,id:op.id,v:op.expectedVersion,d:op.data};
  });
  // One statement. Conflict in any member suppresses every write; SQL constraint errors abort it.
  return {args:[JSON.stringify(items)],sql:`
    WITH incoming AS MATERIALIZED (
      SELECT value->>'$.c' c,value->>'$.id' id,value->>'$.v' v,value->'$.d' d FROM json_each(?)
    ), blocked AS MATERIALIZED (
      SELECT 1 FROM incoming i LEFT JOIN muja_documents m
        ON m.collection_name=i.c AND m.document_id=i.id
      LEFT JOIN muja_collections k ON k.name=i.c
      WHERE k.name IS NULL OR COALESCE(m.version,0)<>i.v LIMIT 1
    )
    INSERT INTO muja_documents(collection_name,document_id,data,version)
    SELECT c,id,d,v+1 FROM incoming WHERE NOT EXISTS(SELECT 1 FROM blocked)
    ON CONFLICT(collection_name,document_id) DO UPDATE SET
      data=excluded.data,version=excluded.version,updated_at=unixepoch()
    RETURNING collection_name,document_id,version`};
}
