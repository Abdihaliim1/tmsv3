import { describe, it, expect } from 'vitest';
import { calculatePeriodFinancials } from '../businessLogic';

const oo = { id: 'oo1', employeeType: 'owner_operator', type: 'OwnerOperator', firstName: 'O', lastName: 'O', payment: { type: 'percentage', percentage: 0.88 } };
const insurance = { id: 'e1', type: 'insurance', category: 'insurance', amount: 800, date: '2026-12-01', status: 'approved', paidBy: 'company', truckId: 't9' };
const settlement = (patch: any = {}) => ({ id: 's1', type: 'driver', driverId: 'oo1', status: 'processed', periodStart: '2026-12-01', periodEnd: '2026-12-07', deductions: { insurance: 200 }, recoveredExpenses: [], loadIds: [], loads: [], grossPay: 0, netPay: 0, ...patch });
const run = (settlements: any[]) => calculatePeriodFinancials({
  loads: [], expenses: [insurance], settlements, invoices: [], drivers: [oo],
  periodStart: new Date(2026, 11, 1), periodEnd: new Date(2026, 11, 31, 23, 59, 59, 999),
} as never);

describe('T6t O/O weekly insurance taken in settlements lowers P&L insurance', () => {
  it('$800 company insurance less $200 taken from the O/O = $600 cost', () => {
    const r = run([settlement()]);
    expect(r.ooInsuranceRecovered).toBe(200);
    expect(r.operatingExpenses).toBe(600);
  });
  it('void settlements and other months do not count; never below $0', () => {
    expect(run([settlement({ status: 'void' })]).operatingExpenses).toBe(800);
    expect(run([settlement({ periodStart: '2026-11-02', periodEnd: '2026-11-08' })]).operatingExpenses).toBe(800);
    expect(run([settlement({ deductions: { insurance: 5000 } })]).operatingExpenses).toBe(0);
  });
});
