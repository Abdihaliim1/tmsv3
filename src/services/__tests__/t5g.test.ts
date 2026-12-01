import { describe, it, expect, vi } from 'vitest';
import { applySettlementPayeeChange } from '../part2T3d';
import { normalizeImportedLoadStatus, parseImportedMiles, skippedRowsCsv, buildSelectOptions } from '../importCsv';

describe('T5g handler/import', () => {
  it('payee change resets all manual setters', () => {
    const setters = Object.fromEntries(['a','b','c'].map(k => [k, vi.fn()]));
    const setDriver = vi.fn(), setDispatcher = vi.fn(), setLoads = vi.fn();
    applySettlementPayeeChange({ type:'driver', value:'d1', setDriver, setDispatcher, setLoads, manualSetters:setters });
    expect(setDriver).toHaveBeenCalledWith('d1'); expect(setLoads).toHaveBeenCalledWith([]);
    for (const s of Object.values(setters)) expect(s).toHaveBeenCalledWith(0);
  });
  it('maps typed status words', () => {
    expect(normalizeImportedLoadStatus('In Transit')).toBe('in_transit');
    expect(normalizeImportedLoadStatus('in-transit')).toBe('in_transit');
    expect(normalizeImportedLoadStatus('Delivered')).toBe('delivered');
    expect(normalizeImportedLoadStatus('Delivered with BOL')).toBe('delivered_with_bol');
    expect(normalizeImportedLoadStatus('TONU')).toBe('tonu');
  });
  it('parses spaced/comma miles and rejects abc', () => {
    expect(parseImportedMiles('1,234').value).toBe(1234);
    expect(parseImportedMiles(' 1234 ').value).toBe(1234);
    expect(parseImportedMiles('abc').ok).toBe(false);
  });
  it('skipped CSV uses real file row and guards formulas', () => {
    const csv = skippedRowsCsv([{ row:2, reason:'=SUM(A1)' }]);
    expect(csv).toContain('2,');
    expect(csv).toContain(`"'=SUM(A1)"`);
    expect(csv).not.toMatch(/,=SUM/);
  });
  it('keeps selected inactive item with label but hides others', () => {
    const opts = buildSelectOptions([
      { id:'t1', trailerNumber:'T1', status:'inactive' },
      { id:'t2', trailerNumber:'T2', status:'available' },
      { id:'t3', trailerNumber:'T3', status:'inactive' },
    ], 't1', 'trailer');
    expect(opts.map(o=>o.id)).toEqual(['t1','t2']);
    expect(opts[0].label).toBe('T1 (inactive)');
    const brokers = buildSelectOptions([
      { id:'b1', name:'Old', isActive:false }, { id:'b2', name:'New', isActive:true },
    ], 'b1', 'broker');
    expect(brokers[0].label).toBe('Old (inactive)');
    expect(brokers.map(o=>o.id)).toEqual(['b1','b2']);
  });
});
