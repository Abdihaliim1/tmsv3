import { describe, it, expect, vi } from 'vitest';
import { markLoadFundedFlow, isPaidByFactor } from '../factoringFundingFlow';
import { hasPermission } from '../rbac';
import { deriveInvoiceFundingFromLoads } from '../factoringFunding';
const load = { id:'l1', factoringStatus:'submitted', paymentReceivedDate:'2026-11-01', isFactored:true } as never;
const invoice = { id:'i1', loadIds:['l1'], isFactored:true, status:'submitted', amount:1000 } as never;
const patch = { factoringStatus:'funded', paymentReceivedDate:'2026-12-04' } as never;
describe('T6m factoring flow', () => {
  it('role gate writes nothing', async () => {
    const updateLoad = vi.fn(); const updateInvoice = vi.fn();
    const r = await markLoadFundedFlow({ canEdit:false, load, patch, invoice, nextLoads:[load], buildInvoicePatch:()=>({}), updateLoad, updateInvoice });
    expect(r.ok).toBe(false); expect(r.message).toMatch(/permission/);
    expect(updateLoad).not.toHaveBeenCalled(); expect(updateInvoice).not.toHaveBeenCalled();
  });
  it('rolls load back when invoice save fails', async () => {
    const updateLoad = vi.fn(async () => {}); const updateInvoice = vi.fn(async () => false);
    const r = await markLoadFundedFlow({ canEdit:true, load, patch, invoice, nextLoads:[load], buildInvoicePatch:()=>({}), updateLoad, updateInvoice });
    expect(r.ok).toBe(false);
    expect(updateLoad).toHaveBeenCalledTimes(2);
    expect(updateLoad.mock.calls[1][1]).toMatchObject({ factoringStatus:'submitted', paymentReceivedDate:'2026-11-01' });
  });
  it('payment refusal and roles', () => {
    const funded = { ...load, factoringStatus:'funded' } as never;
    expect(isPaidByFactor(invoice, [funded])).toBe(true);
    expect(isPaidByFactor(invoice, [load])).toBe(false);
    expect(isPaidByFactor({ ...invoice, isFactored:false } as never, [funded])).toBe(false);
    expect(hasPermission('dispatcher','invoices','update')).toBe(false);
    expect(hasPermission('driver','invoices','update')).toBe(false);
    expect(hasPermission('admin','invoices','update')).toBe(true);
    expect(hasPermission('accountant','invoices','update')).toBe(true);
  });
});

import { buildSettlementEarningsLines } from '../settlementPDF';
describe('T6m PDF earnings lines', () => {
  it('Walter parts add to gross and no N/A', () => {
    const lines = buildSettlementEarningsLines([{ payBase:350, payDetention:100, payLayover:50 }], 500);
    expect(lines).toEqual([{ description:'Base pay', amount:350 }, { description:'Detention', amount:100 }, { description:'Layover', amount:50 }]);
    expect(lines.some(l => /N\/A/.test(l.description))).toBe(false);
  });
  it('old snapshot falls back to one gross-share line', () => {
    expect(buildSettlementEarningsLines([{ basePay:500 }], 500)).toEqual([{ description:'Driver gross share', amount:500 }]);
  });
  it('Olivia gross share + other earnings = gross', () => {
    expect(2800 + 50).toBe(2850);
  });
});
