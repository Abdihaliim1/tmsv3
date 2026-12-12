import { describe, it, expect } from 'vitest';
import { allocateStateMiles } from '../stateMiles';

describe('T6t multi-stop miles reach every stop state (owner rule)', () => {
  it('TX -> OK -> KS, 900 miles: each leg 450, split half to each end', () => {
    expect(allocateStateMiles({ originState: 'TX', destState: 'KS', miles: 900, stopStates: ['TX', 'OK', 'KS'] }))
      .toEqual([{ state: 'TX', miles: 225 }, { state: 'OK', miles: 450 }, { state: 'KS', miles: 225 }]);
  });
  it('miles always add up to the load total', () => {
    const segs = allocateStateMiles({ miles: 1000, stopStates: ['tx', 'OK', 'MO', 'IL'] });
    expect(segs.map(s => s.state)).toEqual(['TX', 'OK', 'MO', 'IL']);
    expect(Math.round(segs.reduce((a, s) => a + s.miles, 0) * 100) / 100).toBe(1000);
  });
  it('two-state and same-state loads are unchanged', () => {
    expect(allocateStateMiles({ originState: 'TX', destState: 'OK', miles: 500, stopStates: ['TX', 'TX', 'OK'] }))
      .toEqual([{ state: 'TX', miles: 250 }, { state: 'OK', miles: 250 }]);
    expect(allocateStateMiles({ originState: 'TX', destState: 'OK', miles: 500 }))
      .toEqual([{ state: 'TX', miles: 250 }, { state: 'OK', miles: 250 }]);
  });
});
