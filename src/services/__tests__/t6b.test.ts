import { describe, it, expect } from 'vitest';
import { LUMPER_LABEL } from '../reportExpenseTotals';
import { getLumperCostForLoad } from '../businessLogic';
describe('T6b lumper label', () => {
  it('label and amount include driver-paid lumper', () => {
    expect(LUMPER_LABEL).toBe('Lumper (company and driver paid)');
    expect(getLumperCostForLoad({ id:'l1', lumperFee:100, lumperAmount:100, lumperPaidBy:'driver' } as never, [])).toBe(100);
  });
});
