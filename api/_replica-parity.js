// Compare the entire managed Firestore dataset without writing or exposing values.
// A new routing control database may be initialized only when the two replicas
// agree. Limits prevent an unexpected full-project scan of unbounded size.
export async function verifyReplicaParity({primary, temporary, collections, maxDocuments, normalize, requiredNonEmpty=[]}) {
  const counts = {}, mismatches = [];
  let primaryTotal = 0, temporaryTotal = 0;
  for (const collection of collections) {
    const [left,right] = await Promise.all([
      primary.collection(collection).limit(Math.max(1,maxDocuments-primaryTotal+1)).get(),
      temporary.collection(collection).limit(Math.max(1,maxDocuments-temporaryTotal+1)).get()
    ]);
    primaryTotal += left.size;
    temporaryTotal += right.size;
    if (primaryTotal>maxDocuments || temporaryTotal>maxDocuments) {
      throw Object.assign(new Error('Jumlah dokumen melewati batas verifikasi aman.'),{code:'CONTROL_VERIFY_LIMIT'});
    }
    const rightDocs = new Map(right.docs.map(doc=>[doc.id,JSON.stringify(normalize(doc.data()))]));
    let primaryOnly=0, different=0, matching=0;
    for (const doc of left.docs) {
      if (!rightDocs.has(doc.id)) primaryOnly++;
      else if (JSON.stringify(normalize(doc.data()))!==rightDocs.get(doc.id)) different++;
      else matching++;
      rightDocs.delete(doc.id);
    }
    const row={collection,primary:left.size,temporary:right.size,primaryOnly,temporaryOnly:rightDocs.size,different,matching};
    counts[collection]={primary:left.size,temporary:right.size};
    if(primaryOnly||rightDocs.size||different)mismatches.push(row);
  }
  const missingRequired=requiredNonEmpty.filter(name=>!counts[name]?.primary||!counts[name]?.temporary);
  return {verified:mismatches.length===0&&missingRequired.length===0,primaryTotal,temporaryTotal,counts,mismatches,missingRequired};
}
