import { describe, it, expect } from 'vitest';
import { getReportingRevenue, getCompanyPaidLumperCost, calculateTruckPaymentsForPeriod, roundFactoringFee } from '../businessLogic';
import { exportSettlementsToCSV } from '../exportService';
import { tryParseDateOnlyLocal } from '../../utils/dateOnly';
import { defaultTaxTypeForNewDriver, validateTruckNumber, canMutateInvoice, shouldClearOnLogout, recoveredExpenseIds } from '../dataSafety';
import { LoadStatus } from '../../types';
import type { Expense, Load, Settlement, Truck } from '../../types';

const load = (patch: Partial<Load> = {}) => ({ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:2000, deliveryDate:'2026-11-01', pickupDate:'2026-10-30', ...patch } as unknown as Load);

describe('T5d Group 1', () => {
  it('subtracts broker-paid lumper from reporting revenue', () => {
    expect(getReportingRevenue(load({ rate:1850, grandTotal:2000, lumperFee:150, lumperAmount:150, lumperPaidBy:'broker' }))).toBe(1850);
  });
  it('counts lumper once when an expense row exists', () => {
    const l = load({ lumperFee:150, lumperAmount:150, lumperPaidBy:'company' });
    const exp = { id:'e1', loadId:'l1', type:'lumper', amount:150, date:'2026-11-01', status:'approved' } as Expense;
    expect(getCompanyPaidLumperCost([l], [exp])).toBe(0);
    expect(getCompanyPaidLumperCost([l], [])).toBe(150);
  });
  it('includes lease payments in Fleet cost', () => {
    const truck = { id:'t1', monthlyPayment:1000, leaseStartDate:'2026-11-01' } as Truck;
    expect(calculateTruckPaymentsForPeriod([truck], new Date(2026,10,1), new Date(2026,10,30))).toBe(1000);
  });
});

describe('T5d Group 2', () => {
  it('parses date-only as local November', () => {
    const d = tryParseDateOnlyLocal('2026-11-01')!;
    expect(d.getMonth()).toBe(10);
    expect(d.getDate()).toBe(1);
  });
  it('rounds factoring to cents', () => {
    expect(roundFactoringFee(1234.57, 2.5)).toBe(30.86);
  });
});

describe('T5d Group 3 helpers', () => {
  it('settlement CSV carries reimbursement, taxes and recovered expenses', () => {
    const s = { id:'s1', type:'driver', settlementNumber:'S1', grossPay:1000, netPay:900, totalDeductions:100, lumperReimbursement:50, taxes:{federal:10,state:2,socialSecurity:6.2,medicare:1.45,total:19.65}, recoveredExpenses:[{expenseId:'e1',description:'Fuel',amount:25}] } as Settlement;
    const csv = exportSettlementsToCSV([s]);
    expect(csv).toContain('Lumper Reimbursement');
    expect(csv).toContain('Federal Tax');
    expect(csv).toContain('Recovered Expenses');
    expect(csv).toContain('Fuel: 25.00');
    expect(csv).toContain('900.00');
  });
  it('new company driver has no preselected tax type', () => {
    expect(defaultTaxTypeForNewDriver('Company')).toBeUndefined();
    expect(defaultTaxTypeForNewDriver('OwnerOperator')).toBe('1099');
  });
  it('recovers expense ids from a settlement', () => {
    expect(recoveredExpenseIds({ recoveredExpenses:[{expenseId:'e1',description:'x',amount:1}] } as Settlement)).toEqual(['e1']);
  });
  it('paid invoices are immutable', () => {
    expect(canMutateInvoice('paid')).toBe(false);
    expect(canMutateInvoice('pending')).toBe(true);
  });
  it('refuses empty and duplicate truck numbers', () => {
    expect(() => validateTruckNumber('', [])).toThrow('required');
    expect(() => validateTruckNumber('101', [{ number:'101' }])).toThrow('already exists');
  });
  it('clears company and import keys on logout', () => {
    expect(shouldClearOnLogout('tms_t1_company_profile')).toBe(true);
    expect(shouldClearOnLogout('tms_import_history')).toBe(true);
    expect(shouldClearOnLogout('unrelated')).toBe(false);
  });
});
