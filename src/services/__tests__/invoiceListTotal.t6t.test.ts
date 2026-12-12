import { describe, it, expect } from 'vitest';
import { calculateInvoiceListStats } from '../invoiceListStats';
import { calculateOutstandingBalance } from '../paymentService';

// L10 tester, January: INV-2026-1001 ($1,811, factored, not funded yet) and
// INV-2026-1007 ($1,885.25, factored and funded; $47.13 fee).
const loads: any[] = [
  { id: 'c102', rate: 1668, fscAmount: 143, grandTotal: 1811, factoringStatus: 'submitted' },
  { id: 'c103', rate: 1727, fscAmount: 158.25, grandTotal: 1885.25, factoringStatus: 'funded', actualReceived: 1838.12 },
];
const today = new Date(2026, 0, 20);
const inv1001 = (paid: number): any => ({ id: 'i1', invoiceNumber: 'INV-2026-1001', amount: 1811, isFactored: true, status: paid > 0 ? 'partial' : 'pending', paidAmount: paid, payments: paid ? [{ amount: paid }] : [], loadIds: ['c102'], dueDate: '2026-02-20' });
const inv1007: any = { id: 'i7', invoiceNumber: 'INV-2026-1007', amount: 1885.25, isFactored: true, status: 'paid', fundingStatus: 'funded', paidAmount: 1838.12, loadIds: ['c103'], dueDate: '2026-02-20' };

describe('T6t invoice list Total stays the sum of invoice amounts', () => {
  it('partial payments of $40 then $100 total lower the balance and do not raise Total', () => {
    expect(calculateOutstandingBalance(inv1001(40), loads)).toBe(1771);
    expect(calculateInvoiceListStats([inv1001(40)], today, loads).total).toBe(1811);
    expect(calculateInvoiceListStats([inv1001(100)], today, loads).total).toBe(1811);
  });
  it('a funded factored invoice counts its gross, so Total is $3,696.25, not $3,649.12', () => {
    const stats = calculateInvoiceListStats([inv1001(0), inv1007], today, loads);
    expect(Math.round(stats.total * 100) / 100).toBe(3696.25);
  });
});
