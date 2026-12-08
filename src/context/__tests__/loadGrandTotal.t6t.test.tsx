// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id:'l1', loadNumber:'T1030', status:'available', rate:1000, fscAmount:100, miles:380, grandTotal:1100, pickupDate:'2026-12-03', deliveryDate:'2026-12-04', updatedAt:'2026-12-04T00:00:00.000Z' }]);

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
describe('T6t load grand total is always set', () => {
  const mount = async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    return () => ctx;
  };
  it('a new load saved without a total gets rate + FSC + accessorials', async () => {
    const ctx = await mount();
    await act(async () => { await ctx().addLoad({ loadNumber: 'NEW-1', status: 'available', customerName: 'Acme', rate: 2000, fscAmount: 150, detentionAmount: 75, pickupDate: '2026-12-08', deliveryDate: '2026-12-09', originCity: 'A', originState: 'TX', destCity: 'B', destState: 'OK', miles: 300 }); });
    const added = h.saved.find(l => l.customerName === 'Acme');
    expect(added.grandTotal).toBe(2225);
  });
  it('editing the rate without a new total rebuilds the total', async () => {
    const ctx = await mount();
    const l = ctx().loads.find((x: any) => x.id === 'l1');
    await act(async () => { await ctx().updateLoad('l1', { rate: 1500, updatedAt: l.updatedAt }, 'rate fix'); });
    const last = h.saved[h.saved.length - 1];
    expect(last.grandTotal).toBe(1600);
  });
});
