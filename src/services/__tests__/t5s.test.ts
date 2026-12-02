import { describe, it, expect, vi } from 'vitest';
import { runImportRows, runImportFilesWithHistory } from '../importRunner';
describe('T5s import safety', () => {
  it('continues after a rejected row and keeps Row 4 error', async () => {
    const saved:number[]=[];
    const r = await runImportRows({ rows:[1,2,3,4], startRow:2, importRow: async n => {
      if (n===3) throw new Error('bad row'); saved.push(n); return 'success';
    }});
    expect(saved).toEqual([1,2,4]);
    expect(r.success).toBe(3);
    expect(r.errors).toBe(1);
    expect(r.errorList[0]).toContain('Row 4:');
  });
  it('times out a hanging row and continues', async () => {
    const r = await runImportRows({ rows:[1,2,3], startRow:2, timeoutMs:10, importRow: async n => {
      if (n===2) return new Promise(() => {}); return 'success';
    }});
    expect(r.success).toBe(2);
    expect(r.errors).toBe(1);
    expect(r.errorList.join(' ')).toMatch(/Save timed out/);
  });
  it('writes one history entry for two files', async () => {
    const onHistory=vi.fn();
    const r = await runImportFilesWithHistory({ files:['a','b'], type:'Loads', source:'a,b',
      importFile: async () => ({ success:2,warnings:0,errors:0,errorList:[],total:2 }),
      onHistory });
    expect(r.total).toBe(4);
    expect(onHistory).toHaveBeenCalledTimes(1);
    expect(onHistory.mock.calls[0][0].total).toBe(4);
  });
  it('writes history once when the loop itself throws', async () => {
    const onHistory=vi.fn();
    await runImportFilesWithHistory({ files:['a'], type:'Loads', source:'a',
      importFile: async () => { throw new Error('progress exploded'); }, onHistory }).catch(() => {});
    expect(onHistory).toHaveBeenCalledTimes(1);
    expect(onHistory.mock.calls[0][0].status).toBe('failed');
    expect(onHistory.mock.calls[0][0].errors).toBe(1);
  });
});
