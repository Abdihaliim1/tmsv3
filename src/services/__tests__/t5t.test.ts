import { describe, it, expect, vi } from 'vitest';
import { runImportFilesWithHistory } from '../importRunner';
describe('T5t bad file does not stop import', () => {
  it('empty first, good 2 rows second', async () => {
    const onHistory=vi.fn();
    const r = await runImportFilesWithHistory({ files:['empty.csv','good.csv'], type:'Loads', source:'two',
      getName: f => f,
      importFile: async f => {
        if (f==='empty.csv') throw new Error('Empty file');
        return { success:2,warnings:0,errors:0,errorList:[],total:2 };
      }, onHistory });
    expect(r.success).toBe(2);
    expect(r.errors).toBe(1);
    expect(r.errorList).toContain('File empty.csv: Empty file');
    expect(onHistory).toHaveBeenCalledTimes(1);
  });
  it('good first, empty second', async () => {
    const onHistory=vi.fn();
    const r = await runImportFilesWithHistory({ files:['good.csv','empty.csv'], type:'Loads', source:'two',
      getName: f => f,
      importFile: async f => {
        if (f==='empty.csv') throw new Error('Empty file');
        return { success:1,warnings:0,errors:0,errorList:[],total:1 };
      }, onHistory });
    expect(r.success).toBe(1);
    expect(r.errors).toBe(1);
    expect(onHistory).toHaveBeenCalledTimes(1);
  });
});
