import { describe, it, expect } from 'vitest';
import { convertPlannedFees } from '../plannedFeeConversion';
import { calculateOutstandingBalance, calculateARAgingBuckets } from '../paymentService';
import { validateNonNegativeImportNumber } from '../importCsv';
import { resolveDispatcherCommission } from '../businessLogic';
import { canMarkLoadsFunded } from '../factoringFundingFlow';
import { LoadStatus } from '../../types';

describe('T6o round 9', () => {
  it('planner converts FSC and per-mile primary', () => {
    const planned = { totalMiles:400, fees:{ primaryFee:1850, primaryFeeType:'flat', fscAmount:0.25, fscType:'per_mile', accessoryFees:{detention:200} } };
    const out = convertPlannedFees(planned);
    expect(out.fscAmount).toBe(100);
    expect(out.totalCharge).toBe(2150);
    expect(convertPlannedFees({ totalMiles:400, fees:{ primaryFee:1850, primaryFeeType:'flat', fscAmount:10, fscType:'percentage', accessoryFees:{} } }).fscAmount).toBe(185);
    expect(convertPlannedFees({ totalMiles:400, fees:{ primaryFee:1850, primaryFeeType:'flat', fscAmount:100, fscType:'flat', accessoryFees:{} } }).fscAmount).toBe(100);
    expect(convertPlannedFees({ totalMiles:400, fees:{ primaryFee:2.5, primaryFeeType:'per_mile', fscAmount:0, fscType:'flat', accessoryFees:{} } }).rate).toBe(1000);
  });
  it('factor-paid invoice has no customer balance or AR bucket', () => {
    const inv = { id:'i', amount:2500, paidAmount:2437.5, isFactored:true, status:'paid', fundingStatus:'funded', dueDate:'2026-10-01' } as never;
    expect(calculateOutstandingBalance(inv)).toBe(0);
    expect(calculateARAgingBuckets([inv], new Date(2026,11,4)).total).toBe(0);
    expect(calculateOutstandingBalance({ ...inv, isFactored:false } as never)).toBe(62.5);
  });
  it('import numeric validation', () => {
    expect(validateNonNegativeImportNumber('-100','rate').ok).toBe(false);
    expect(validateNonNegativeImportNumber('-5','amount').ok).toBe(false);
    expect(validateNonNegativeImportNumber('abc','rate').ok).toBe(false);
    expect(validateNonNegativeImportNumber('100','rate').ok).toBe(true);
    expect(validateNonNegativeImportNumber('','rate').ok).toBe(true);
  });
  it('no dispatcher commission on TONU', () => {
    const dispatcher = { id:'d', dispatcherCommissionType:'percentage', dispatcherCommissionRate:10 } as never;
    const tonu = { id:'t', status:LoadStatus.TONU, rate:2000, dispatcherCommissionAmount:25, dispatcherCommissionType:'flat_fee', dispatcherCommissionRate:50, miles:100 } as never;
    expect(resolveDispatcherCommission(tonu, dispatcher).amount).toBe(0);
    expect(resolveDispatcherCommission({ ...tonu, dispatcherCommissionAmount:0, dispatcherCommissionType:'per_mile', dispatcherCommissionRate:1 } as never, dispatcher).amount).toBe(0);
    const delivered = { id:'l', status:LoadStatus.Delivered, rate:2000, miles:100 } as never;
    expect(resolveDispatcherCommission(delivered, dispatcher).amount).toBe(200);
  });
  it('bulk funding roles', () => {
    expect(canMarkLoadsFunded('admin')).toBe(true);
    expect(canMarkLoadsFunded('accountant')).toBe(true);
    expect(canMarkLoadsFunded('dispatcher')).toBe(false);
    expect(canMarkLoadsFunded('driver')).toBe(false);
  });
});
