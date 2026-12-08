// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadPlannedLoads = vi.fn(async () => [{
    id: 'p1', systemLoadNumber: 'PL-1', status: 'planned', totalMiles: 900, rateConUrl: 'https://x/rc.pdf',
    customer: { name: 'Acme' }, fees: { primaryFee: 2000 },
    pickups: [{ shipper: { city: 'Dallas', state: 'TX' }, pickupDate: '2026-12-03' }],
    deliveries: [{ consignee: { city: 'Tulsa', state: 'OK' }, deliveryDate: '2026-12-04' }, { consignee: { city: 'Wichita', state: 'KS' }, deliveryDate: '2026-12-04' }],
  }]);
  out.loadEmployeesForUser = vi.fn(async () => [
    { id: 'd1', employeeType: 'driver', type: 'Company', firstName: 'D', lastName: 'One', status: 'active', payment: { type: 'per_mile', perMileRate: 0.6 } },
    { id: 'e1', employeeType: 'dispatcher', firstName: 'Dis', lastName: 'P', status: 'active' },
  ]);
  out.getPlannedLoad = vi.fn(async () => null);
  out.saveLoad = vi.fn(async (_t: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  out.savePlannedLoad = vi.fn(async () => {});
  out.saveTrip = vi.fn(async () => {});
  out.saveDocument = vi.fn(async () => {});
  out.updateDocumentWithVersion = vi.fn(async () => {});
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn(async () => {}), releaseUniqueKey: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';

describe('T6t trip from a multi-stop planned load', () => {
  it('stores miles for TX, OK and KS', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.plannedLoads.length).toBe(1));
    await waitFor(() => expect(ctx.drivers.length).toBe(1));
    await act(async () => {
      await ctx.dispatchPlannedLoadsToTrip(['p1'], {
        driverId: 'd1', driverName: 'D One', truckId: 't1', truckNumber: '101', trailerNumber: 'TR1', dispatcherId: 'e1',
        totalMiles: 900, pickupDate: '2026-12-03', deliveryDate: '2026-12-04',
      });
    });
    const load = h.saved[h.saved.length - 1];
    expect(load.stateMiles).toEqual([{ state: 'TX', miles: 225 }, { state: 'OK', miles: 450 }, { state: 'KS', miles: 225 }]);
  });
});
