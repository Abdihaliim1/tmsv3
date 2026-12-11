import { describe, expect, it } from 'vitest';
import { Invoice, Load, LoadStatus } from '../../types';
import { calculateFactoringAccrual, calculatePeriodFinancials, getInvoiceFeeAllocations } from '../businessLogic';
import { buildMarkLoadFundedPatch, deriveInvoiceFundingFromLoads, getLoadAllocatedFee, summarizeFactoredLoads } from '../factoringFunding';
import { buildInvoiceLinkedLoadPatch } from '../invoiceLoadPatch';
import { calculateLoadProfit } from '../loadProfit';
import { allocatePaymentAcrossLoads } from '../paymentService';

const load = (id: string, rate: number): Load => ({
  id, rate, deliveryDate: id === 'A' ? '2026-01-31' : '2026-02-01',
  status: LoadStatus.Invoiced, isFactored: true,
} as Load);
const invoice = (loads: Load[], factoringFee: number): Invoice => ({
  id: 'INV', isFactored: true, factoringFee, factoringFeePercent: 2.5,
  loadIds: loads.map(l => l.id), amount: loads.reduce((sum, l) => sum + l.rate, 0),
} as Invoice);

describe('Round 1 #26: split the parent amount once, with stable ties by load ID', () => {
  it.each([100, 0])('allocates two cents among four $%i loads without a negative share', revenue => {
    const split = (ids: string[]) => allocatePaymentAcrossLoads(400, 0.02, ids.map(loadId => ({ loadId, revenue })));
    const expected = [
      { loadId: 'A', paymentAmount: 0.01 }, { loadId: 'B', paymentAmount: 0.01 },
      { loadId: 'C', paymentAmount: 0 }, { loadId: 'D', paymentAmount: 0 },
    ];
    expect(split(['A','B','C','D'])).toEqual(expected);
    expect(split(['D','C','B','A'])).toEqual(expected.reverse());
  });

  it('prioritizes larger fractional shares over ID order and skips zero revenue', () => {
    const rows = [0, 1, 3, 2].map((revenue, i) => ({ loadId: String(i), revenue }));
    expect(allocatePaymentAcrossLoads(6, 0.02, rows).map(r => r.paymentAmount)).toEqual([0, 0, 0.01, 0.01]);
    for (let paid = 1; paid <= 600; paid++) {
      const cents = allocatePaymentAcrossLoads(6, paid / 100, rows).map(r => Math.round(r.paymentAmount * 100));
      expect(cents.reduce((a, b) => a + b, 0)).toBe(paid);
      expect(cents.every(n => n >= 0)).toBe(true);
    }
  });

  it('matches linked fees, partial and final funding, and expected and actual net on the audit invoice', () => {
    const loads = [load('B', 1000.20), load('A', 1000.20)];
    const inv = invoice(loads, 50.01);
    expect(loads.map(l => getLoadAllocatedFee(l, inv))).toEqual([25, 25.01]);
    expect(loads.map(l => buildInvoiceLinkedLoadPatch(l, inv, null).factoringFee)).toEqual([25, 25.01]);
    const funded = loads.map(l => ({ ...l, ...buildMarkLoadFundedPatch(l, inv) }));
    expect(deriveInvoiceFundingFromLoads(inv, [funded[0], loads[1]]).paidAmount).toBe(975.20);
    expect(deriveInvoiceFundingFromLoads(inv, funded).paidAmount).toBe(1950.39);
    expect(summarizeFactoredLoads(funded.map(load => ({ load, invoice: inv })))).toMatchObject({
      expectedFees: 50.01, expectedNet: 1950.39, actualNetReceived: 1950.39,
    });
    expect(summarizeFactoredLoads([{ load: funded[0], invoice: inv }]).expectedFees).toBe(25);
  });

  it('allocates a tiny historical fee without a negative last fee in P&L, independent of order', () => {
    const loads = ['D','C','B','A'].map(id => load(id, 100));
    const inv = invoice(loads, 0.02);
    const result = calculateFactoringAccrual(loads, [inv]);
    expect(result.byLoadId).toEqual({ A: 0.01, B: 0.01, C: 0, D: 0 });
    expect(result.actualFees).toBe(0.02);
    expect(calculateFactoringAccrual([...loads].reverse(), [inv]).byLoadId).toEqual(result.byLoadId);
  });

  it('uses the same shares when linking, funding one load, showing one row and totaling profit', () => {
    const loads = ['D', 'C', 'B', 'A'].map(id => load(id, 100));
    const inv = invoice(loads, 0.02);
    const fees = getInvoiceFeeAllocations(loads, [inv]);
    const funded = loads.map(l => ({
      ...l, ...buildMarkLoadFundedPatch(l, inv, 2.5, 'Ref', '2026-02-03', fees),
    }));
    expect(funded.map(l => l.paymentAmount)).toEqual([100, 100, 99.99, 99.99]);
    expect(deriveInvoiceFundingFromLoads(inv, funded).paidAmount).toBe(399.98);
    for (const l of loads) {
      const fee = fees.get(l.id);
      expect(buildInvoiceLinkedLoadPatch(l, inv, null, [], fees).factoringFee).toBe(fee);
      expect(summarizeFactoredLoads([{ load: l, invoice: inv }], fees).expectedFees).toBe(fee);
      expect(calculateLoadProfit(l, { invoices: [inv], invoiceFeesByLoad: fees }).factoringFee).toBe(fee);
      expect(calculateFactoringAccrual([l], [inv], [], { invoiceFeesByLoad: fees }).actualFees).toBe(fee);
    }
  });

  it('allocates before filtering an invoice by reporting month', () => {
    const loads = ['A', 'B', 'C', 'D'].map(id => load(id, 100));
    const inv = invoice(loads, 0.02);
    const month = (m: number) => calculatePeriodFinancials({
      loads, invoices: [inv], drivers: [], settlements: [], expenses: [],
      periodStart: new Date(2026, m, 1), periodEnd: new Date(2026, m + 1, 0),
    }).factoringFees;
    expect([month(0), month(1)]).toEqual([0.01, 0.01]);
  });
});
