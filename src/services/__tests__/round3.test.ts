import { describe, it, expect } from 'vitest';
import { generateRecordId, generateShortId } from '../../utils/idGenerator';
describe('finding 30', () => {
  it('record IDs are full UUIDs, not display short IDs', () => {
    const id = generateRecordId();
    expect(id).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i);
    expect(id.length).toBeGreaterThan(generateShortId().length);
    expect(new Set(Array.from({length:1000}, () => generateRecordId())).size).toBe(1000);
  });
});

import { getLumperCostForLoad } from '../businessLogic';
import { LoadStatus } from '../../types';
describe('finding 18 lumper', () => {
  const load = { id:'l1', status:LoadStatus.Delivered, lumperFee:80, lumperAmount:80, lumperPaidBy:'company' } as never;
  it('rejected matching lumper does not suppress the charge', () => {
    expect(getLumperCostForLoad(load, [{ id:'e', loadId:'l1', type:'lumper', amount:80, status:'rejected', paidBy:'company' }] as never)).toBe(80);
    expect(getLumperCostForLoad(load, [{ id:'e', loadId:'l1', type:'lumper', amount:80, status:'approved', paidBy:'company' }] as never)).toBe(0);
  });
});

import { buildUnitOperatingRows } from '../unitOperating';
import { calculatePeriodFinancials } from '../businessLogic';
describe('finding 17 unit parity', () => {
  it('no policy expense means no recovery and units match P&L', () => {
    const driver = { id:'oo', type:'OwnerOperator', employeeType:'owner_operator', currentTruckId:'t1', payment:{ type:'flat_rate', flatRate:0 } } as never;
    const settlements = [1,2,3,4].map(i => ({ id:`s${i}`, type:'driver', driverId:'oo', status:'paid', periodEnd:`2026-01-0${i+1}`, deductions:{ insurance:276.92 }, recoveredExpenses:[] })) as never[];
    const data = { loads:[], trucks:[{ id:'t1', number:'101', ownership:'leased' }], expenses:[], drivers:[driver], employees:[], settlements, invoices:[], factoringCompanies:[], periodStart:new Date(2026,0,1), periodEnd:new Date(2026,0,31) };
    const unit = buildUnitOperatingRows(data as never); const shared = calculatePeriodFinancials(data as never);
    expect(shared.ooInsuranceRecovered).toBe(0);
    expect(unit.totals.net).toBe(shared.netProfit);
    expect(unit.rows.reduce((s,r)=>s+(r.ooInsuranceRecovered||0),0)).toBe(0);
  });
  it('company factoring estimate wins over first factor', () => {
    const load = { id:'l1', loadNumber:'L1', status:'delivered', rate:1000, grandTotal:1000, miles:100, deliveryDate:'2026-01-05', pickupDate:'2026-01-05' } as never;
    const data = { loads:[load], trucks:[], expenses:[], drivers:[], employees:[], settlements:[], invoices:[], factoringCompanies:[{id:'f',feePercentage:3}], periodStart:new Date(2026,0,1), periodEnd:new Date(2026,0,31), defaultFactoringFeePercent:2.5 };
    const unit = buildUnitOperatingRows(data as never); const shared = calculatePeriodFinancials({ ...data, drivers:[], employees:[] } as never);
    expect(unit.totals.factoring).toBe(shared.factoringFees);
    expect(unit.totals.net).toBe(shared.netProfit);
  });
});
