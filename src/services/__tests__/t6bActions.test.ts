import { describe, it, expect, vi, beforeEach } from 'vitest';
const downloadCSV = vi.fn();
const exportSettlementsToCSV = vi.fn(() => 'csv');
vi.mock('../exportService', () => ({
  downloadCSV: (...a: unknown[]) => downloadCSV(...a),
  exportSettlementsToCSV: (...a: unknown[]) => exportSettlementsToCSV(...a),
}));
import { exportSettlementsAction, printSettlementsAction, refreshSettlementsAction } from '../settlementTableActions';
const s = (id:string) => ({ id, settlementNumber:id } as never);
describe('T6b settlement table actions', () => {
  beforeEach(() => { downloadCSV.mockClear(); exportSettlementsToCSV.mockClear(); });
  it('exports exactly the two shown rows', () => {
    expect(exportSettlementsAction([s('a'), s('b')])).toBe(true);
    expect(exportSettlementsToCSV).toHaveBeenCalledWith([s('a'), s('b')]);
    expect(downloadCSV).toHaveBeenCalledTimes(1);
  });
  it('exports one filtered row', () => {
    expect(exportSettlementsAction([s('a')])).toBe(true);
    expect(exportSettlementsToCSV).toHaveBeenCalledWith([s('a')]);
  });
  it('no rows makes no file', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    expect(exportSettlementsAction([])).toBe(false);
    expect(downloadCSV).not.toHaveBeenCalled();
    alert.mockRestore();
  });
  it('print and refresh handlers', () => {
    const print = vi.fn(); expect(printSettlementsAction([s('a')], print)).toBe(true); expect(print).toHaveBeenCalled();
    const message = vi.fn(); refreshSettlementsAction(undefined, message); expect(message).toHaveBeenCalledWith('Settlements are up to date.');
  });
});
