import { describe, it, expect } from 'vitest';
import { buildImportHistory } from '../importRunner';
describe('T5q import history', () => {
  it('writes partial with counts after mid-loop failure', () => {
    const h = buildImportHistory({ type:'Loads', source:'loads.csv', total:10, success:2, warnings:0, errors:1 });
    expect(h.status).toBe('partial');
    expect(h.success).toBe(2);
    expect(h.errors).toBe(1);
  });
});
