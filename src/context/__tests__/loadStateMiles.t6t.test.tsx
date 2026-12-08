// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id:'l1', loadNumber:'T1030', status:'delivered', rate:1000, miles:380, originState:'TX', destState:'OK', stateMiles:[{ state:'TX', miles:200 }, { state:'OK', miles:180 }], deliveryDate:'2026-12-04', pickupDate:'2026-12-03', updatedAt:'2026-12-04T00:00:00.000Z' }]);
  out.saveLoad = vi.fn(async (_t: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  out.saveDocument = vi.fn(async () => {});
  out.updateDocumentWithVersion = vi.fn(async (_t: string, _c: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';
describe('T6t load mile edit updates state miles', () => {
  it('editing 380 to 1380 miles with the old split saves a split summing 1380', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx.loads.length).toBe(1));
    const l = ctx.loads[0];
    await act(async () => { await ctx.updateLoad('l1', { miles: 1380, stateMiles: l.stateMiles, updatedAt: l.updatedAt }, 'fix miles'); });
    const last = h.saved[h.saved.length - 1];
    expect(last.stateMiles.reduce((s: number, r: any) => s + r.miles, 0)).toBe(1380);
  });
});
