import { describe, it, expect } from 'vitest';
import { calculateOutstandingBalance, calculateARAgingBuckets } from '../paymentService';

const loads: any[] = [
  { id:'a', rate:3000, grandTotal:3000, factoringStatus:'funded', actualReceived:2925 },
  { id:'b', rate:2000, grandTotal:2000, factoringStatus:'submitted' },
];
const inv: any = { id:'i1', amount:5000, isFactored:true, status:'partial', fundingStatus:'approved', paidAmount:2925, loadIds:['a','b'], dueDate:'2099-01-01' };

describe('T6t factored invoice balance', () => {
  it('partly funded: balance is the gross of unfunded loads, fees not owed', () => {
    expect(calculateOutstandingBalance(inv, loads)).toBe(2000);
    expect(calculateARAgingBuckets([inv], new Date(2026, 11, 8), loads).current).toBe(2000);
  });
  it('without loads or not factored keeps old math', () => {
    expect(calculateOutstandingBalance(inv)).toBe(2075);
    expect(calculateOutstandingBalance({ ...inv, isFactored:false }, loads)).toBe(2075);
  });
});
import { calculateInvoiceListStats } from '../invoiceListStats';
describe('T6t invoice list stats for partly funded factored invoice', () => {
  it('partial outstanding is unfunded gross', () => {
    expect(calculateInvoiceListStats([inv], new Date(2026, 11, 8), loads).partial).toBe(2000);
  });
});
