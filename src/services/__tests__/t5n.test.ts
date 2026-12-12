import { describe, it, expect } from 'vitest';
import { emptyMoveStateMiles } from '../emptyMoveMiles';
describe('T5n empty move miles', () => {
  it('counts miles for state miles and IFTA', () => {
    const rows = emptyMoveStateMiles([{ id:'t1', isEmptyMove:true, totalMiles:150, fromState:'TX', toState:'OK' } as never]);
    expect(rows).toEqual([{ state:'TX', miles:75 }, { state:'OK', miles:75 }]);
  });
});
