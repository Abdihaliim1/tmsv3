// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id:'l1', loadNumber:'T1', status:'dispatched', driverId:'d1', rate:1000, fscAmount:100, detentionAmount:75, miles:500, tonuFee:250, grandTotal:1425, driverBasePay:300, driverTotalGross:300, pickupDate:'2026-12-03', deliveryDate:'2026-12-04', updatedAt:'2026-12-04T00:00:00.000Z' }]);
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
describe('T6t TONU load bills only the TONU fee plus detention and layover', () => {
  it('dispatched to TONU (owner rule: TONU only from Dispatched) via edit: total becomes 250 fee + 75 detention, no linehaul or FSC', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await waitFor(() => expect(ctx.drivers.length).toBe(1));
    const l = ctx.loads[0];
    await act(async () => { await ctx.updateLoad('l1', { status: 'tonu', updatedAt: l.updatedAt }, 'truck not used'); });
    expect(h.saved[h.saved.length - 1].grandTotal).toBe(325);
  });
  it('dispatched to TONU (owner rule: TONU only from Dispatched) via status change: total becomes 325', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await waitFor(() => expect(ctx.drivers.length).toBe(1));
    await act(async () => { await ctx.updateLoadStatus('l1', 'tonu', { changedByName: 'A', changedByRole: 'admin', note: 'truck not used' }); });
    expect(h.saved[h.saved.length - 1].grandTotal).toBe(325);
  });
});

