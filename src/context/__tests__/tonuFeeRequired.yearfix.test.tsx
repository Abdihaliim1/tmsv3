// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id:'l1', loadNumber:'T1', status:'dispatched', driverId:'d1', rate:1000, miles:500, grandTotal:1000, driverBasePay:300, driverTotalGross:300, pickupDate:'2026-12-03', deliveryDate:'2026-12-04', updatedAt:'2026-12-04T00:00:00.000Z' }]);
  out.loadEmployeesForUser = vi.fn(async () => [{ id:'d1', employeeType:'driver', type:'Company', firstName:'D', lastName:'One', status:'active', payment:{ type:'per_mile', perMileRate:0.6 } }]);

  out.saveLoad = vi.fn(async (_t: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  out.saveDocument = vi.fn(async () => {});
  out.updateDocumentWithVersion = vi.fn(async (_t: string, _c: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn(async () => {}), releaseUniqueKey: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';
describe('T6t year fix C: no TONU without a fee, on every save path', () => {
  it('updateLoad and updateLoadStatus refuse TONU with no fee; with a fee it saves', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    const e1 = await ctx.updateLoad('l1', { status: 'tonu' }).catch((e: any) => e);
    expect(e1?.message).toBe('Enter the TONU fee first');
    const e2 = await ctx.updateLoadStatus('l1', 'tonu', { changedByName: 'A', changedByRole: 'admin' }).catch((e: any) => e);
    expect(e2?.message).toBe('Enter the TONU fee first');
    expect(ctx.loads[0].status).toBe('dispatched');
    await act(async () => { await ctx.updateLoad('l1', { status: 'tonu', tonuFee: 250 }); });
    expect(ctx.loads[0].status).toBe('tonu');
  });
});
