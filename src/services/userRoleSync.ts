import type { User as FirebaseUser } from 'firebase/auth';
import { collection, doc, getDocsFromServer, getDocFromServer, runTransaction, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserMembership, UserRole } from '../types/tenant';

const roles = new Set<UserRole>(['admin', 'accountant', 'dispatcher', 'driver', 'viewer']);

/**
 * The membership path identifies the company. Same as the database rules:
 * - a missing active flag means active (memberships saved before the flag existed); false suspends;
 * - a membership with no role (saved before company roles existed) uses `profileRole`, the role
 *   kept on the user's own profile, which users cannot change themselves.
 */
export function activeMembership(id: string, data: Partial<UserMembership>, profileRole?: string | null): UserMembership | null {
  if (data.active === false) return null;
  if (data.tenantId !== undefined && data.tenantId !== id) return null;
  const role = data.role && roles.has(data.role) ? data.role
    : profileRole && roles.has(profileRole as UserRole) ? (profileRole as UserRole) : null;
  if (!role) return null;
  return { tenantId: id, role, tenantName: data.tenantName || 'Unknown Company', active: true, joinedAt: data.joinedAt };
}

/** Registration and the auth listener can run together. Never replace an existing profile. */
export async function ensureViewerProfile(user: FirebaseUser, displayName?: string) {
  const ref = doc(db, 'users', user.uid);
  await runTransaction(db, async tx => {
    const existing = await tx.get(ref);
    const now = new Date().toISOString();
    if (!existing.exists()) {
      tx.set(ref, { email: user.email, displayName: displayName ?? user.displayName ?? '',
        role: 'viewer', createdAt: now, updatedAt: now });
    } else if (displayName !== undefined) {
      tx.update(ref, { displayName, updatedAt: now });
    }
  });
}

/** UID and email are from the current Auth session. This private index never grants a role. */
export async function upsertEmailIndex(user: FirebaseUser): Promise<void> {
  const email = user.email?.toLowerCase();
  if (!user.emailVerified || !email || email.includes('/')) return;
  await setDoc(doc(db, 'emailIndex', email), { uid: user.uid, email, updatedAt: new Date().toISOString() }, { merge: true });
}

export interface CompanyMember {
  uid: string;
  email: string;
  role: UserRole;
  active: boolean;
}

/** Names come from the trusted company directory. Access comes from the current membership. */
export async function loadCompanyMembers(tenantId: string): Promise<CompanyMember[]> {
  const list = await getDocsFromServer(collection(db, 'tenants', tenantId, 'members'));
  return Promise.all(list.docs.map(async row => {
    const member = await getDocFromServer(doc(db, 'users', row.id, 'memberships', tenantId));
    const data = member.data();
    if (!data || !roles.has(data.role) || (data.tenantId !== undefined && data.tenantId !== tenantId)) {
      throw new Error('Company access records need review.');
    }
    return { uid: row.id, email: row.data().email, role: data.role, active: data.active === true };
  }));
}

/** No browser write can grant a role or restore a suspended account. */
export function suspendCompanyMember(tenantId: string, uid: string) {
  return updateDoc(doc(db, 'users', uid, 'memberships', tenantId), { active: false });
}
