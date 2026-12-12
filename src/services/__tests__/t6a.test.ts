import { describe, it, expect } from 'vitest';
import { buildReportExpenseTotals, finalReportExpenses } from '../reportExpenseTotals';
describe('T6a Reports page total', () => {
  it('counts factoring once and keeps the identity', () => {
    const expenses = buildReportExpenseTotals({
      companyExpenses: [{ id:'e1', amount:450, type:'insurance', status:'approved', paidBy:'company' }] as never,
      truckPayments: 1200,
      revenueLoads: [{ id:'l1', rate:1000, lumperFee:200, lumperAmount:200, lumperPaidBy:'driver' }] as never,
      expenses: [],
      factoringFees: 954.41,
    });
    const dispatcher = 100;
    const final = finalReportExpenses(expenses.total, 954.41, dispatcher);
    expect(expenses.total).toBe(2804.41);
    expect(final).toBe(2904.41);
    expect(final).not.toBe(expenses.total + 954.41 + dispatcher);
  });
});
