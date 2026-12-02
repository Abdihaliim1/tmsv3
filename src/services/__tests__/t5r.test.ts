import { describe, it, expect, vi } from 'vitest';
import { runImportWithHistory } from '../importRunner';
describe('T5r import history finally', () => {
  it('writes partial history when loop throws after 2 rows', async () => {
    const onHistory = vi.fn();
    await runImportWithHistory({
      rows:[1,2,3,4], startRow:2, type:'Loads', source:'x.csv', onHistory,
      saveRow: async n => { if (n===3) throw new Error('loop exploded'); return 'success'; },
    }).catch(() => {});
    expect(onHistory).toHaveBeenCalledTimes(1);
    const h = onHistory.mock.calls[0][0];
    expect(h.success).toBe(2);
    expect(h.status).toBe('partial');
    expect(h.errors).toBe(1);
  });
});
