import { describe, it, expect } from 'vitest';
import { buildTrailerPickerOptions } from '../trailerOptions';

const trailers = [
  { id:'a', trailerNumber:'T-A', type:'flatbed', status:'available' },
  { id:'b', trailerNumber:'T-B', type:'dry_van', status:'in_use', assignedTruckId:'t1', number:'T-B2' },
  { id:'m', trailerNumber:'T-M', type:'reefer', status:'maintenance', assignedTruckId:'t2' },
  { id:'r', trailerNumber:'T-R', type:'flatbed', status:'repair' },
  { id:'i', trailerNumber:'T-I', type:'tanker', status:'inactive' },
];

describe('T5h trailer picker', () => {
  it('offers only available/in_use for a new load, preserving labels', () => {
    const opts = buildTrailerPickerOptions(trailers, '');
    expect(opts.map(o => o.id)).toEqual(['a', 'b']);
    expect(opts[0].label).toBe('T-A - flatbed');
    expect(opts[1].label).toBe('T-B - dry van (Assigned)');
  });
  it('keeps the selected maintenance trailer with status label', () => {
    const opts = buildTrailerPickerOptions(trailers, 'm');
    expect(opts.map(o => o.id)).toEqual(['a', 'b', 'm']);
    expect(opts.find(o => o.id === 'm')?.label).toBe('T-M - reefer (Assigned) (maintenance)');
  });
  it('keeps selected inactive trailer with inactive label', () => {
    const opts = buildTrailerPickerOptions(trailers, 'i');
    expect(opts.find(o => o.id === 'i')?.label).toBe('T-I - tanker (inactive)');
  });
});
