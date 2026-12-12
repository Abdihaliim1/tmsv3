import { describe, it, expect, vi } from 'vitest';
import { markAllFundedFlow, buildInvoiceFactoringFields } from '../factoringFundingFlow';
import { buildLoadFeesFromPlanned } from '../plannedFeeConversion';
import { validateImportRowNumbers } from '../importCsv';
import { runImportRows } from '../importRunner';

describe('T6p', () => {
  it('bulk funding refuses dispatcher/driver/no role and funds pending for admin', () => {
    const items = [{ load:{ id:'a', factoringStatus:'submitted' } }, { load:{ id:'b', factoringStatus:'funded' } }];
    for (const role of ['dispatcher','driver',undefined]) {
      const r = markAllFundedFlow({ role, items, canMark: r => r === 'admin' || r === 'accountant', onMessage: vi.fn() });
      expect(r.ok).toBe(false); expect(r.message).toMatch(/permission/);
    }
    const admin = markAllFundedFlow({ role:'admin', items, canMark: r => r === 'admin', onMessage: vi.fn() });
    expect(admin.ok).toBe(true); expect(admin.pendingIds).toEqual(['a']);
  });
  it('no-load factoring fields use form fee percent', () => {
    expect(buildInvoiceFactoringFields({ isFactored:false, feePercent:2.5, amount:500, invoiceDate:'2026-12-04' })).toEqual({ isFactored:false });
    const f = buildInvoiceFactoringFields({ isFactored:true, company:{ id:'fc-1', name:'Factor' }, feePercent:2.5, amount:500, invoiceDate:'2026-12-04' });
    expect(f).toMatchObject({ isFactored:true, factoringFee:12.5, netFundedAmount:487.5, fundingStatus:'submitted', factoringCompanyId:'fc-1' });
    expect(buildInvoiceFactoringFields({ isFactored:true, company:{ id:'fc-1', name:'Factor' }, feePercent:3, amount:500, invoiceDate:'2026-12-04' }).factoringFee).toBe(15);
  });
  it('planner load fees use trip miles and dollar FSC', () => {
    const planned = { totalMiles:0, fees:{ primaryFee:1850, primaryFeeType:'flat', fscAmount:0.25, fscType:'per_mile', accessoryFees:{detention:200} } };
    const out = buildLoadFeesFromPlanned(planned, 400);
    expect(out).toMatchObject({ rate:1850, fscAmount:100, grandTotal:2150, fscType:'per_mile', fscRate:0.25 });
    const old = { totalMiles:400, fees:{ primaryFee:1000, primaryFeeType:'flat', fscAmount:100, fscType:'flat', accessoryFees:{} } };
    expect(buildLoadFeesFromPlanned(old, 400).grandTotal).toBe(1100);
  });
  it('preview/import validation causes row errors and skips', async () => {
    expect(validateImportRowNumbers('loads', { rate:-100 })).toMatch(/rate cannot be negative/);
    expect(validateImportRowNumbers('loads', { rate:'abc' })).toMatch(/rate must be a number/);
    const rows = [{ rate:'100' }, { rate:'-100' }, { rate:'abc' }];
    const res = await runImportRows({ rows, startRow:2, importRow: async (row:any) => {
      const err = validateImportRowNumbers('loads', row);
      return err ? `Load X: ${err}` : 'success';
    }});
    expect(res.success).toBe(1); expect(res.errors).toBe(2);
    expect(res.errorList[0]).toMatch(/Row 3:.*rate cannot be negative/);
    expect(res.errorList[1]).toMatch(/Row 4:.*rate must be a number/);
  });
});
