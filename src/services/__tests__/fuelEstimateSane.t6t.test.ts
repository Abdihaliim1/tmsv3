import { describe, it, expect } from 'vitest';
import { estimateFuelCost, calculateLoadProfit } from '../loadProfit';

const load = { id: 'l1', loadNumber: 'OD-01-09', status: 'delivered', rate: 2000, fscAmount: 150, grandTotal: 2150, miles: 1000, pickupDate: '2026-01-29', deliveryDate: '2026-01-30' } as never;
const fuel = [{ id: 'f1', type: 'fuel', date: '2026-01-15', gallons: 290, amount: 921.05 }] as never[];

describe('T6t fuel estimate is never absurd (tester audit: $17,644 on a 1,000-mile load)', () => {
  it('a normal fleet MPG (6.5) gives about $489 of fuel for 1,000 miles', () => {
    const r = estimateFuelCost(load, { fleetMpg: 6.5, fuelExpenses: fuel });
    expect(r?.cost).toBeCloseTo(1000 / 6.5 * (921.05 / 290), 2);
  });
  it('an impossible fleet MPG (0.18) gives no estimate, so profit is not wrecked', () => {
    expect(estimateFuelCost(load, { fleetMpg: 0.18, fuelExpenses: fuel })).toBeNull();
    const p = calculateLoadProfit(load, { fleetMpg: 0.18, fuelExpenses: fuel });
    expect(p.fuelEstimate).toBeNull();
    expect(p.profit).toBeGreaterThan(-1000);
  });
  it('an impossible price per gallon ($900/gal from a mistyped entry) gives no estimate', () => {
    expect(estimateFuelCost(load, { fleetMpg: 6.5, fuelExpenses: [{ id: 'f2', type: 'fuel', date: '2026-01-15', gallons: 1, amount: 900 }] as never[] })).toBeNull();
  });
});
