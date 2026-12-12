/**
 * R2b-1: bring memberships saved before company roles up to the new shape.
 * Works with a firebase-admin Firestore and Auth. Nothing is written by planMembershipMigration.
 *
 * For every users/{uid}/memberships/{tenantId}:
 * - no tenantId          -> set tenantId to the path's company
 * - no active flag       -> set active: true (only an explicit false suspends)
 * - no valid role        -> copy users/{uid}.role when it is one of the five roles,
 *                           otherwise report it for review (no change, no access)
 * - no tenants/{tenantId}/members/{uid} directory entry -> create { email }
 * For every users/{uid} with the old isPlatformAdmin: true flag:
 * - report it; with applyPlatformClaims, set the isPlatformAdmin Auth claim
 */
export const ROLES = ['admin', 'accountant', 'dispatcher', 'driver', 'viewer'];

export async function planMembershipMigration(db) {
  const changes = [];
  const review = [];
  const memberships = await db.collectionGroup('memberships').get();
  const profiles = new Map();
  const profileOf = async uid => {
    if (!profiles.has(uid)) {
      const snap = await db.doc(`users/${uid}`).get();
      profiles.set(uid, snap.exists ? snap.data() : null);
    }
    return profiles.get(uid);
  };
  for (const m of memberships.docs) {
    const uid = m.ref.parent.parent?.id;
    if (!uid || m.ref.parent.parent.parent.id !== 'users') continue;
    const tenantId = m.id;
    const data = m.data();
    const patch = {};
    if (data.tenantId !== undefined && data.tenantId !== tenantId) {
      review.push({ uid, tenantId, reason: `membership says tenantId ${data.tenantId}` });
      continue;
    }
    if (data.tenantId === undefined) patch.tenantId = tenantId;
    if (data.active === undefined) patch.active = true;
    const profile = await profileOf(uid);
    if (!ROLES.includes(data.role)) {
      if (profile && ROLES.includes(profile.role)) patch.role = profile.role;
      else {
        // Nothing is changed for a record that needs a person to decide.
        review.push({ uid, tenantId, reason: 'no role on the membership or the profile' });
        continue;
      }
    }
    if (Object.keys(patch).length) changes.push({ path: m.ref.path, uid, tenantId, patch });
    const dir = await db.doc(`tenants/${tenantId}/members/${uid}`).get();
    if (!dir.exists) {
      changes.push({ path: `tenants/${tenantId}/members/${uid}`, uid, tenantId,
        patch: { email: profile?.email || '', addedAt: new Date().toISOString(), addedBy: 'migration' }, create: true });
    }
  }
  const platform = [];
  const flagged = await db.collection('users').where('isPlatformAdmin', '==', true).get();
  for (const u of flagged.docs) platform.push({ uid: u.id, email: u.data().email || '' });
  return { changes, review, platform };
}

export async function applyMembershipMigration(db, auth, plan, { applyPlatformClaims = false } = {}) {
  let written = 0;
  for (const c of plan.changes) {
    if (c.create) await db.doc(c.path).create(c.patch).catch(e => { if (e.code !== 6) throw e; });
    else await db.doc(c.path).set(c.patch, { merge: true });
    written++;
  }
  let claims = 0;
  if (applyPlatformClaims) {
    for (const p of plan.platform) {
      const user = await auth.getUser(p.uid).catch(() => null);
      if (!user) continue;
      await auth.setCustomUserClaims(p.uid, { ...(user.customClaims || {}), isPlatformAdmin: true });
      claims++;
    }
  }
  return { written, claims };
}
