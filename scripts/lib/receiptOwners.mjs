/**
 * R2b-3: receipts uploaded before files carried an owner tag cannot be opened by the
 * driver who sent them (the rules match customMetadata.ownerUid). For every expense with a
 * receipt and a driver whose employee record is linked to a login, plan to tag the file
 * with that login as its owner. Nothing is written by planReceiptOwners.
 */
export function receiptPath(tenantId, saved, bucketName) {
  if (!saved || typeof saved !== 'string') return null;
  let path = saved;
  if (!saved.startsWith('tenants/')) {
    try {
      const url = new URL(saved);
      const prefix = `/v0/b/${bucketName}/o/`;
      if (url.protocol === 'gs:' && url.host === bucketName) path = decodeURIComponent(url.pathname.slice(1));
      else if (url.pathname.startsWith(prefix)) path = decodeURIComponent(url.pathname.slice(prefix.length));
      else return null;
    } catch {
      return null;
    }
  }
  const parts = path.split('/');
  return parts.length === 5 && parts[0] === 'tenants' && parts[1] === tenantId && parts[2] === 'expenses' && parts[3] === 'receipts'
    ? path : null;
}

export async function planReceiptOwners(db, bucket) {
  const tag = [];
  const review = [];
  const tenants = await db.collection('tenants').get();
  for (const t of tenants.docs) {
    const employees = new Map((await db.collection(`tenants/${t.id}/employees`).get()).docs.map(e => [e.id, e.data()]));
    const expenses = await db.collection(`tenants/${t.id}/expenses`).get();
    for (const e of expenses.docs) {
      const x = e.data();
      if (!x.receipt || !x.driverId) continue;
      const path = receiptPath(t.id, x.receipt, bucket.name);
      if (!path) { review.push({ tenantId: t.id, expenseId: e.id, reason: 'receipt is not a company receipt path' }); continue; }
      const owner = employees.get(x.driverId)?.linkedUserId;
      if (!owner) { review.push({ tenantId: t.id, expenseId: e.id, reason: 'driver has no linked login' }); continue; }
      const file = bucket.file(path);
      const [exists] = await file.exists();
      if (!exists) { review.push({ tenantId: t.id, expenseId: e.id, reason: `file missing: ${path}` }); continue; }
      const [meta] = await file.getMetadata();
      const current = meta.metadata?.ownerUid;
      if (current === owner) continue;
      if (current) { review.push({ tenantId: t.id, expenseId: e.id, reason: `file already owned by ${current}` }); continue; }
      tag.push({ tenantId: t.id, expenseId: e.id, path, ownerUid: owner });
    }
  }
  return { tag, review };
}

export async function applyReceiptOwners(bucket, plan) {
  for (const t of plan.tag) await bucket.file(t.path).setMetadata({ metadata: { ownerUid: t.ownerUid } });
  return { tagged: plan.tag.length };
}
