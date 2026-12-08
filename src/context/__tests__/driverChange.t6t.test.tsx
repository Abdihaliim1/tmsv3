// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id:'l1', loadNumber:'T1', status:'dispatched', driverId:'d1', truckId:'t1', truckNumber:'101', rate:1000, miles:500, grandTotal:1000, driverBasePay:300, driverTotalGross:300, pickupDate:'2026-12-03', deliveryDate:'2026-12-04', updatedAt:'2026-12-04T00:00:00.000Z' }]);
  out.loadEmployeesForUser = vi.fn(async () => [
    { id:'d1', employeeType:'driver', type:'Company', firstName:'D', lastName:'One', status:'active', truckId:'t1', payment:{ type:'per_mile', perMileRate:0.6 } },
    { id:'d2', employeeType:'driver', type:'Company', firstName:'D', lastName:'Two', status:'active', truckId:'t2', payment:{ type:'per_mile', perMileRate:0.5 } },
  ]);
  out.loadTrucks = vi.fn(async () => [{ id:'t1', number:'101', truckNumber:'101', status:'available' }, { id:'t2', number:'202', truckNumber:'202', status:'available' }]);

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
describe('T6t changing the driver brings their truck and pay', () => {
  it('assigning driver Two moves the load to truck 202 and re-stores pay at $0.50/mi', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await waitFor(() => expect(ctx.drivers.length).toBe(2));
    await waitFor(() => expect(ctx.trucks.length).toBe(2));
    const l = ctx.loads[0];
    await act(async () => { await ctx.updateLoad('l1', { driverId: 'd2', driverName: 'D Two', updatedAt: l.updatedAt }); });
    const last = h.saved[h.saved.length - 1];
    expect(last.truckId).toBe('t2');
    expect(last.truckNumber).toBe('202');
    expect(last.driverTotalGross).toBe(250);
  });
  it('a change that names the truck keeps that truck', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await waitFor(() => expect(ctx.trucks.length).toBe(2));
    const l = ctx.loads[0];
    await act(async () => { await ctx.updateLoad('l1', { driverId: 'd2', truckId: 't1', updatedAt: l.updatedAt }); });
    expect(h.saved[h.saved.length - 1].truckId).toBe('t1');
  });
});
