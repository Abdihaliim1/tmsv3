import { describe, it, expect } from 'vitest';
import { calculateSettlementTaxes } from '../settlementRulesT2';

describe('T6t W-2 tax total is exactly 17.15% of gross, rounded once', () => {
  it('ST-2026-1042 (Chris One): $684.60 gross gives $117.41, not $117.42', () => {
    const t = calculateSettlementTaxes(684.60, 'w2', 'Company');
    expect(t.total).toBe(117.41);
    expect(Math.round((t.federal + t.state + t.socialSecurity + t.medicare) * 100) / 100).toBe(117.41);
  });
  it('the totals the tester checked still match: $350.00 -> $60.03, $521.92 -> $89.51; $830 -> $142.35 (exact half cent rounds up)', () => {
    expect(calculateSettlementTaxes(830, 'w2', 'Company').total).toBe(142.35);
    expect(calculateSettlementTaxes(350, 'w2', 'Company').total).toBe(60.03);
    expect(calculateSettlementTaxes(521.92, 'w2', 'Company').total).toBe(89.51);
  });
  it('every cent amount from $0.01 to $2,000.00 in $0.37 steps: total = round(17.15%) and the lines add up', () => {
    for (let c = 1; c <= 200000; c += 37) {
      const g = c / 100;
      const t = calculateSettlementTaxes(g, 'w2', 'Company');
      expect(t.total).toBe(Math.round(c * 1715 / 10000) / 100);
      expect(Math.round((t.federal + t.state + t.socialSecurity + t.medicare) * 100)).toBe(Math.round(t.total * 100));
    }
  });
});
