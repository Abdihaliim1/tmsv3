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
  /** null: an old membership with no role saved on it; the admin should set one. */
  role: UserRole | null;
  active: boolean;
}

/** Names come from the trusted company directory. Access comes from the current membership. */
export async function loadCompanyMembers(tenantId: string): Promise<CompanyMember[]> {
  const list = await getDocsFromServer(collection(db, 'tenants', tenantId, 'members'));
  return Promise.all(list.docs.map(async row => {
    const member = await getDocFromServer(doc(db, 'users', row.id, 'memberships', tenantId));
    const data = member.data();
    if (!data || (data.tenantId !== undefined && data.tenantId !== tenantId)) {
      throw new Error('Company access records need review.');
    }
    // Old memberships may have no role and no active flag (missing active means active).
    return { uid: row.id, email: row.data().email, role: roles.has(data.role) ? data.role : null, active: data.active !== false };
  }));
}

/** Suspend one person's access to this company (an admin of the company, never their own). */
export function suspendCompanyMember(tenantId: string, uid: string) {
  return updateDoc(doc(db, 'users', uid, 'memberships', tenantId), { active: false });
}

/** Rebuilt by R2b-2: company admins manage people in their own company. */
export class AccessError extends Error {}

/** UID of a person who has signed in once with this (verified) email, or null. */
export async function findUidByEmail(email: string): Promise<string | null> {
  const key = email.trim().toLowerCase();
  if (!key || key.includes('/')) return null;
  const snap = await getDocFromServer(doc(db, 'emailIndex', key));
  return snap.exists() ? String(snap.data().uid || '') || null : null;
}

/**
 * Give a person access to this company with a role (or change their role / reactivate).
 * The person must have signed in once with that email. Returns their UID.
 */
export async function grantCompanyAccess(params: {
  tenantId: string; tenantName?: string; email?: string | null; uid?: string | null; role: UserRole; actorUid: string;
}): Promise<string> {
  const { tenantId, role, actorUid } = params;
  if (!roles.has(role)) throw new AccessError(`Unknown role ${role}.`);
  const uid = params.uid || (params.email ? await findUidByEmail(params.email) : null);
  if (!uid) {
    throw new AccessError(`${params.email || 'This person'} has not signed in yet. Ask them to create an account and verify their email, then try again.`);
  }
  if (uid === actorUid) throw new AccessError('You cannot change your own access. Ask another admin of this company.');
  const now = new Date().toISOString();
  await runTransaction(db, async tx => {
    const ref = doc(db, 'users', uid, 'memberships', tenantId);
    const dirRef = doc(db, 'tenants', tenantId, 'members', uid);
    const existing = await tx.get(ref);
    // The company name shown in the person's company picker.
    const tenantName = params.tenantName || String((await tx.get(doc(db, 'tenants', tenantId))).data()?.name || 'Company');
    const base = { tenantId, tenantName, role, active: true, addedBy: actorUid, updatedAt: now };
    if (existing.exists()) tx.update(ref, base);
    else tx.set(ref, { ...base, joinedAt: now });
    tx.set(dirRef, { email: (params.email || '').trim().toLowerCase(), addedAt: now, addedBy: actorUid, updatedAt: now }, { merge: true });
  });
  return uid;
}

/** Change the role of someone already in this company. */
export function setCompanyMemberRole(tenantId: string, uid: string, role: UserRole) {
  if (!roles.has(role)) throw new AccessError(`Unknown role ${role}.`);
  return updateDoc(doc(db, 'users', uid, 'memberships', tenantId), { tenantId, role, updatedAt: new Date().toISOString() });
}

/** Give a suspended person access again. */
export function reactivateCompanyMember(tenantId: string, uid: string) {
  return updateDoc(doc(db, 'users', uid, 'memberships', tenantId), { tenantId, active: true, updatedAt: new Date().toISOString() });
}
