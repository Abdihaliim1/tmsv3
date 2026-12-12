/**
 * Codex finding 06: Generate Settlement must be all-or-nothing and never double-claim.
 * Runs the app's own commitSettlementTransaction against the Firestore emulator, signed in
 * as an accountant, with the real database rules.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { initializeTestEnvironment, RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc } from 'firebase/firestore';

const holder = vi.hoisted(() => ({ db: null as unknown }));
vi.mock('../../src/lib/firebase', () => ({ get db() { return holder.db; }, auth: {}, storage: {} }));
import { commitSettlementTransaction } from '../../src/services/firestoreService';

const PROJECT = 'demo-tmsv3-settlement-tx';
const T = 'co';
let env: RulesTestEnvironment;

beforeAll(async () => {
  env = await initializeTestEnvironment({
    projectId: PROJECT,
    firestore: { host: '127.0.0.1', port: 8085, rules: readFileSync(resolve('firestore.rules'), 'utf8') },
  });
  await env.withSecurityRulesDisabled(async ctx => {
    const d = ctx.firestore();
    await setDoc(doc(d, 'users/acct'), { role: 'accountant' });
    await setDoc(doc(d, `users/acct/memberships/${T}`), { active: true });
    await setDoc(doc(d, `tenants/${T}`), { name: 'Co' });
    for (const id of ['L1', 'L2', 'L3', 'L4', ...Array.from({ length: 15 }, (_, i) => `W${i}`)]) {
      await setDoc(doc(d, `tenants/${T}/loads/${id}`), { loadNumber: id, status: 'delivered', rate: 1000, driverId: 'oo', pickupDate: '2026-03-02', deliveryDate: '2026-03-03' });
    }
    await setDoc(doc(d, `tenants/${T}/loads/V1`), { loadNumber: 'V1', status: 'delivered', rate: 1000, driverId: 'oo', pickupDate: '2026-03-02', deliveryDate: '2026-03-03', updatedAt: '2026-03-05T10:00:00.000Z' });
    for (const id of ['F7', 'F8', 'F9']) {
      await setDoc(doc(d, `tenants/${T}/expenses/${id}`), { type: 'fuel', amount: 100, paidBy: 'company', status: 'approved', driverId: 'oo', date: '2026-03-02' });
    }
    await setDoc(doc(d, `tenants/${T}/expenses/F1`), { type: 'fuel', amount: 300, paidBy: 'company', status: 'approved', driverId: 'oo', date: '2026-03-02' });
  });
  holder.db = env.authenticatedContext('acct').firestore();
}, 30000);
afterAll(async () => { await env?.cleanup(); });

const settlement = (id: string, extra: Record<string, unknown> = {}) => ({
  id, settlementNumber: `ST-${id}`, type: 'driver', driverId: 'oo', status: 'pending', periodStart: '2026-03-02', periodEnd: '2026-03-08', grossPay: 880, netPay: 880, ...extra,
});
const read = async (path: string) => {
  let data: Record<string, unknown> | undefined;
  await env.withSecurityRulesDisabled(async ctx => { const s = await getDoc(doc(ctx.firestore(), path)); data = s.exists() ? s.data() : undefined; });
  return data;
};

describe('Generate Settlement is one transaction (Codex 06)', () => {
  it('two people generate for the same load at the same moment: exactly one settlement, the other is refused and leaves nothing', async () => {
    const results = await Promise.allSettled([
      commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SA'), linkAs: 'driver', loadIds: ['L1'], expenseIds: ['F1'], carrySourceIds: [] }),
      commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SB'), linkAs: 'driver', loadIds: ['L1'], expenseIds: ['F1'], carrySourceIds: [] }),
    ]);
    expect(results.filter(r => r.status === 'fulfilled')).toHaveLength(1);
    const winner = results[0].status === 'fulfilled' ? 'SA' : 'SB';
    const loser = winner === 'SA' ? 'SB' : 'SA';
    expect((await read(`tenants/${T}/loads/L1`))?.settlementId).toBe(winner);
    expect((await read(`tenants/${T}/expenses/F1`))?.settlementId).toBe(winner);
    expect(await read(`tenants/${T}/settlements/${loser}`)).toBeUndefined();
    const rejected = results.find(r => r.status === 'rejected') as PromiseRejectedResult;
    // Refused either by the transaction's own check or by the database rules.
    expect(String(rejected.reason?.message)).toMatch(/already (on settlement|taken back)|PERMISSION_DENIED/);
  });

  it('a failure midway saves nothing: a missing load stops the settlement and the other load stays free', async () => {
    await expect(commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SC'), linkAs: 'driver', loadIds: ['L2', 'NOPE'], expenseIds: [], carrySourceIds: [] }))
      .rejects.toThrow(/no longer exists/);
    expect(await read(`tenants/${T}/settlements/SC`)).toBeUndefined();
    expect((await read(`tenants/${T}/loads/L2`))?.settlementId).toBeUndefined();
  });

  it('a carried balance is deducted by only one settlement', async () => {
    await commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SD', { carriedFromSettlementIds: ['OLD1'] }), linkAs: 'driver', loadIds: ['L3'], expenseIds: [], carrySourceIds: ['OLD1'] });
    await expect(commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SE', { carriedFromSettlementIds: ['OLD1'] }), linkAs: 'driver', loadIds: ['L4'], expenseIds: [], carrySourceIds: ['OLD1'] }))
      .rejects.toThrow(/carried balance/);
    expect(await read(`tenants/${T}/settlements/SE`)).toBeUndefined();
    expect((await read(`tenants/${T}/loads/L4`))?.settlementId).toBeUndefined();
  });

  it('a normal week: 15 loads and 3 expenses taken back save in one go (within the rules limits)', async () => {
    const loads = Array.from({ length: 15 }, (_, i) => `W${i}`);
    await commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SWEEK'), linkAs: 'driver', loadIds: loads, expenseIds: ['F7', 'F8', 'F9'], carrySourceIds: [] });
    expect((await read(`tenants/${T}/settlements/SWEEK`))?.settlementNumber).toBe('ST-SWEEK');
    for (const id of loads) expect((await read(`tenants/${T}/loads/${id}`))?.settlementId).toBe('SWEEK');
  });

  it('a load changed after the page loaded it (pay worked out on old numbers): nothing is saved', async () => {
    await expect(commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SSTALE'), linkAs: 'driver', loadIds: ['V1'], expenseIds: [], carrySourceIds: [], loadVersions: { V1: '2026-03-04T09:00:00.000Z' } }))
      .rejects.toThrow(/changed by someone else/);
    expect(await read(`tenants/${T}/settlements/SSTALE`)).toBeUndefined();
    const versions = await commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SFRESH'), linkAs: 'driver', loadIds: ['V1'], expenseIds: [], carrySourceIds: [], loadVersions: { V1: '2026-03-05T10:00:00.000Z' } });
    expect(versions.V1 > '2026-03-05T10:00:00.000Z').toBe(true);
    expect((await read(`tenants/${T}/loads/V1`))?.updatedAt).toBe(versions.V1);
  });

  it('create only: saving a second time under the same id is refused', async () => {
    await expect(commitSettlementTransaction({ tenantId: T, mode: 'create', settlement: settlement('SD'), linkAs: 'driver', loadIds: [], expenseIds: [], carrySourceIds: [] }))
      .rejects.toThrow(/already saved/);
  });
});
