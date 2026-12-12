import { describe, it, expect } from 'vitest';
import { calculateLoadProfit, estimateFleetMpg } from '../loadProfit';

const company = { id: 'c1', type: 'Company', taxType: '1099', payment: { type: 'per_mile', perMileRate: 0.6 } } as any;
const oo = { id: 'o1', type: 'OwnerOperator', payment: { type: 'percentage', percentage: 88 } } as any;
const fuel = [{ id: 'f1', type: 'fuel', date: '2026-01-15', gallons: 100, amount: 400 }] as any[];

describe('T6t load profit fixes', () => {
  it('fleet MPG comes from company miles / gallons', () => {
    const loads = [{ id: 'a', driverId: 'c1', miles: 650 }, { id: 'b', driverId: 'o1', miles: 999 }] as any[];
    expect(estimateFleetMpg(loads, fuel, l => l.driverId === 'c1')).toBe(6.5);
  });
  it('company load: fuel estimate included; rate per mile is revenue / miles', () => {
    const load = { id: 'a', status: 'delivered', rate: 1300, grandTotal: 1300, miles: 650, deliveryDate: '2026-01-20', driverId: 'c1' } as any;
    const p = calculateLoadProfit(load, { driver: company, fuelExpenses: fuel, fleetMpg: 6.5 });
    expect(p.fuelEstimate).toBe(400); // 650 mi / 6.5 mpg = 100 gal x $4
    expect(p.ratePerMile).toBe(2);
    expect(p.profit).toBe(1300 - 390 - 400);
  });
  it('owner operator load: no company fuel cost', () => {
    const load = { id: 'b', status: 'delivered', rate: 2000, grandTotal: 2000, miles: 500, deliveryDate: '2026-01-20', driverId: 'o1' } as any;
    const p = calculateLoadProfit(load, { driver: oo, fuelExpenses: fuel, fleetMpg: 6.5 });
    expect(p.fuelEstimate).toBeNull();
    expect(p.profit).toBe(240);
  });
  it('an invoiced TONU load still counts as TONU revenue', () => {
    const load = { id: 't', status: 'invoiced', statusHistory: [{ status: 'dispatched' }, { status: 'tonu' }, { status: 'invoiced' }], rate: 2000, tonuFee: 250, grandTotal: 250, miles: 0, driverId: 'c1' } as any;
    expect(calculateLoadProfit(load, { driver: company }).revenue).toBe(250);
  });
});
