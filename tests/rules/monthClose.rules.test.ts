/**
 * Codex finding 05: a month close and its audit entry are saved together, only that month's
 * key is written (another tab's settings stay), and a failed save leaves nothing.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { collection, doc, getDoc, getDocs, setDoc, updateDoc } from 'firebase/firestore';

const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('../../src/lib/firebase', () => ({ get db() { return holder.db; }, auth: {}, storage: {} }));
import { closeMonthAtomic, reopenMonthAtomic } from '../../src/services/monthCloseStore';

const PROJECT = 'demo-tmsv3-month-close';
const T = 'co';
let env: RulesTestEnvironment;
const admin = { uid: 'boss', role: 'admin' };
const snapshot = { revenue: 1000, driverPay: 600, operatingExpenses: 100, factoringFees: 25, dispatcherCost: 50, netProfit: 225 };

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    for (const [uid, role] of [['boss', 'admin'], ['acct', 'accountant']]) {
      await setDoc(doc(d, `users/${uid}`), { role });
      await setDoc(doc(d, `users/${uid}/memberships/${T}`), { active: true });
    }
    await setDoc(doc(d, `tenants/${T}`), { name: 'Co' });
    await setDoc(doc(d, `tenants/${T}/settings/companyProfile`), { companyName: 'Old name', closedMonths: { '2026-01': { closedAt: 'x', closedBy: 'boss' } } });
  });
  holder.db = env.authenticatedContext('boss').firestore();
}, 30000);
afterAll(async () => { await env?.cleanup(); });

const raw = async () => {
  let profile: Record<string, unknown> | undefined; let audits: Array<Record<string, unknown>> = [];
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    profile = (await getDoc(doc(d, `tenants/${T}/settings/companyProfile`))).data();
    audits = (await getDocs(collection(d, `tenants/${T}/auditLogs`))).docs.map(x => x.data());
  });
  return { profile, audits, closed: (profile?.closedMonths || {}) as Record<string, Record<string, unknown>> };
};

describe('Month close is saved together with its audit entry (Codex 05)', () => {
  it('close keeps settings another tab saved meanwhile and writes the audit entry with it', async () => {
    // Another tab renames the company after this screen loaded the profile.
    await env.withSecurityRulesDisabled(async ctx => {
      await updateDoc(doc(ctx.firestore(), `tenants/${T}/settings/companyProfile`), { companyName: 'New name' });
    });
    const saved = await closeMonthAtomic(T, '2026-02', { closedAt: '2026-03-01T00:00:00Z', closedBy: 'boss', snapshot }, admin);
    expect(Object.keys(saved).sort()).toEqual(['2026-01', '2026-02']);
    const r = await raw();
    expect(r.profile?.companyName).toBe('New name');
    expect(Object.keys(r.closed).sort()).toEqual(['2026-01', '2026-02']);
    expect(r.closed['2026-02'].snapshot).toEqual(snapshot);
    expect(r.closed['2026-02']).not.toHaveProperty('note');
    expect(r.audits.filter(a => a.entityId === '2026-02' && a.action === 'CREATE')).toHaveLength(1);
  });

  it('closing a month twice at once: one close, one audit entry', async () => {
    const res = await Promise.allSettled([
      closeMonthAtomic(T, '2026-03', { closedAt: 'a', closedBy: 'boss' }, admin),
      closeMonthAtomic(T, '2026-03', { closedAt: 'b', closedBy: 'boss' }, admin),
    ]);
    expect(res.filter(x => x.status === 'fulfilled')).toHaveLength(1);
    const r = await raw();
    expect(r.audits.filter(a => a.entityId === '2026-03')).toHaveLength(1);
  });

  it('reopen removes only that month and records the reason', async () => {
    const saved = await reopenMonthAtomic(T, '2026-02', 'late fuel bill', admin);
    expect(Object.keys(saved).sort()).toEqual(['2026-01', '2026-03']);
    const r = await raw();
    expect(Object.keys(r.closed).sort()).toEqual(['2026-01', '2026-03']);
    expect(r.audits.some(a => a.entityId === '2026-02' && a.reason === 'late fuel bill')).toBe(true);
  });

  it('a user who may not close months: refused, and no audit entry is left behind', async () => {
    holder.db = env.authenticatedContext('acct').firestore();
    await expect(closeMonthAtomic(T, '2026-04', { closedAt: 'c', closedBy: 'acct' }, { uid: 'acct', role: 'accountant' })).rejects.toThrow();
    holder.db = env.authenticatedContext('boss').firestore();
    const r = await raw();
    expect(r.closed['2026-04']).toBeUndefined();
    expect(r.audits.filter(a => a.entityId === '2026-04')).toHaveLength(0);
  });
});
