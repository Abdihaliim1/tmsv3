// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { generateUniqueInvoiceNumber } from '../invoiceService';
import { buildInvoiceFundingMenuPatch } from '../factoringFunding';
import { generateSettlementPDF } from '../settlementPDF';
import { jsPDF } from 'jspdf';
process.env.TZ = 'America/New_York';
const year = new Date().getFullYear();
const inv = (seq:number) => ({ id:`i${seq}`, invoiceNumber:`INV-${year}-${seq}` } as never);
beforeEach(() => localStorage.clear());
describe('T6s', () => {
  it('invoice number uses highest existing plus one', () => {
    localStorage.setItem('tms_t1_invoice_counter', JSON.stringify({ year, seq:1002 }));
    expect(generateUniqueInvoiceNumber('t1', [1003,1004,1005,1006,1007,1008,1009].map(inv))).toBe(`INV-${year}-1010`);
    localStorage.clear();
    expect(generateUniqueInvoiceNumber('t1', [1003,1004,1005,1006,1007,1008,1009].map(inv))).toBe(`INV-${year}-1010`);
    localStorage.setItem('tms_t1_invoice_counter', JSON.stringify({ year, seq:1000 }));
    expect(generateUniqueInvoiceNumber('t1', [inv(1001), inv(1002)])).toBe(`INV-${year}-1003`);
  });
  it('funding menu pays no-load invoice', () => {
    const invoice = { id:'i', amount:500, factoringFee:15, isFactored:true, status:'pending', loadIds:[] } as never;
    const patch = buildInvoiceFundingMenuPatch(invoice, 'funded', [], new Date(2026,11,4));
    expect(patch).toMatchObject({ fundingStatus:'funded', status:'paid', paidAmount:485, netFundedAmount:485, paymentMethod:'factoring', factorFundedDate:'2026-12-04', paidAt:'2026-12-04' });
    expect(buildInvoiceFundingMenuPatch(invoice, 'approved', [], new Date(2026,11,4))).toEqual({ fundingStatus:'approved' });
  });
  it('funding menu derives paid/partial from loads', () => {
    const invoice = { id:'i', amount:2000, factoringFee:50, isFactored:true, status:'pending', loadIds:['a','b'] } as never;
    const both = [{ id:'a', isFactored:true, factoringStatus:'funded', fundedAt:'2026-12-04T12:00:00Z', paymentReceivedDate:'2026-12-04' }, { id:'b', isFactored:true, factoringStatus:'funded', fundedAt:'2026-12-04T12:00:00Z', paymentReceivedDate:'2026-12-04' }] as never;
    const one = [{ ...(both as any)[0] }, { id:'b', isFactored:true, factoringStatus:'submitted' }] as never;
    expect(buildInvoiceFundingMenuPatch(invoice, 'funded', both, new Date(2026,11,4))?.status).toBe('paid');
    expect(buildInvoiceFundingMenuPatch(invoice, 'funded', one, new Date(2026,11,4))?.status).toBe('partial');
  });
  it('legacy dispatcher PDF with missing load does not throw', async () => {
    const original = (jsPDF.API as any).save;
    (jsPDF.API as any).save = function () { this.output('arraybuffer'); };
    try {
      const settlement = { id:'s', settlementNumber:'S', type:'dispatcher', dispatcherId:'d1', status:'pending', periodStart:'2026-12-01', periodEnd:'2026-12-07', loadIds:['gone'], loads:[], grossPay:0, netPay:0, totalDeductions:0, taxes:{total:0}, deductions:{} } as never;
      const payee = { id:'d1', firstName:'D', lastName:'P', employeeType:'dispatcher' } as never;
      await expect(generateSettlementPDF(settlement, payee, [], [], { name:'Test' } as never)).resolves.toBeUndefined();
    } finally { (jsPDF.API as any).save = original; }
  });
});
