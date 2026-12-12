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
  out.commitParentWithLinkedLoads = vi.fn(async () => {});
  out.commitSettlementTransaction = vi.fn(async () => {});
  out.updateDocumentWithVersion = vi.fn(async (_t: string, _c: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
const k = vi.hoisted(() => ({ taken: new Set(['settlementNumber_st-2026-1001']), released: [] as string[] }));
vi.mock('../../services/uniqueKeyService', () => ({
  claimUniqueKey: vi.fn(async (p: any) => {
    const id = `${p.kind}_${String(p.value).toLowerCase()}`;
    if (k.taken.has(id)) throw new Error(`Settlement number "${p.value}" already exists. Use a unique settlement number.`);
    k.taken.add(id);
  }),
  releaseUniqueKey: vi.fn(async (p: any) => { k.released.push(p.value); }),
}));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';
describe('T6t settlement numbers are never reused', () => {
  it('a number left by a deleted settlement is skipped, and deleting does not free it', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await act(async () => { await ctx.addSettlement({ type: 'driver', driverId: 'd1', settlementNumber: 'ST-2026-1001', status: 'pending', loadIds: [], loads: [], grossPay: 0, netPay: 0, totalDeductions: 0, deductions: {} }); });
    const created = ctx.settlements[ctx.settlements.length - 1];
    expect(created.settlementNumber).toBe('ST-2026-1002');
    await act(async () => { await ctx.deleteSettlement(created.id); });
    expect(k.released).not.toContain('ST-2026-1002');
  });
});
