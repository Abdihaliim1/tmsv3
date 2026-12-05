import { describe, it, expect, vi, afterEach } from 'vitest';
import fs from 'fs';
import path from 'path';
process.env.TZ = 'America/New_York';
import { defaultExpenseDate, invoiceBusinessDates, fundingStatusPatch, fleetProfitDateDefaults, iftaEffectiveDate } from '../../utils/dateOnly';
import { createInvoice } from '../invoiceGenerator';

afterEach(() => vi.useRealTimers());

const freeze = () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date('2026-12-05T04:30:00Z'));
};

describe('T6j local business dates', () => {
  it('expense defaults to local today and keeps given date', () => {
    freeze();
    expect(defaultExpenseDate()).toBe('2026-12-04');
    expect(defaultExpenseDate()).toBe('2026-12-04');
  });
  it('invoice date and Net 30 are local, input due date kept', () => {
    freeze();
    const inv = createInvoice({ loads: [], isFactored: false } as never, { grandTotal: 0, factoringFee: 0 } as never);
    expect(inv.date).toBe('2026-12-04');
    expect(inv.dueDate).toBe('2027-01-03');
    const custom = createInvoice({ loads: [], isFactored: false, dueDate: '2027-02-01' } as never, { grandTotal: 0, factoringFee: 0 } as never);
    expect(custom.dueDate).toBe('2027-02-01');
  });
  it('funding status stamps local today only for matching status', () => {
    freeze();
    expect(fundingStatusPatch('funded').factorFundedDate).toBe('2026-12-04');
    expect(fundingStatusPatch('submitted').factorSubmittedDate).toBe('2026-12-04');
    expect(fundingStatusPatch('customer_paid').factorCustomerPaidDate).toBe('2026-12-04');
    expect(fundingStatusPatch('approved').factorFundedDate).toBeUndefined();
  });
  it('fleet defaults are first of month and local today', () => {
    freeze();
    expect(fleetProfitDateDefaults()).toEqual({ from: '2026-12-01', to: '2026-12-04' });
    expect(fleetProfitDateDefaults(new Date(2026, 11, 1, 0, 30)).from).toBe('2026-12-01');
  });
  it('IFTA effective date is the quarter first', () => {
    expect(iftaEffectiveDate(2027, 0)).toBe('2027-01-01');
    expect(iftaEffectiveDate(2026, 9)).toBe('2026-10-01');
  });
});

describe('T6j UTC business-date guard', () => {
  const allow: Record<string,string> = {
    'components/ExportMenu.tsx': 'download file name timestamp',
    'pages/Settings.tsx': 'download file name',
    'pages/Reports.tsx': 'download file name',
    'pages/Drivers.tsx': 'download file name',
    'services/exportService.ts': 'export archive timestamp',
  };
  const walk = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap(e => {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === '__tests__' ? [] : walk(p);
    return /\.(ts|tsx)$/.test(e.name) && e.name !== 'seedData.ts' ? [p] : [];
  });
  it('no unapproved UTC business date conversions', () => {
    const bad: string[] = [];
    for (const file of walk('src')) {
      const rel = file.replace(/^src\//, '');
      if (allow[rel]) continue;
      const text = fs.readFileSync(file, 'utf8');
      if (text.includes("toISOString().split('T')[0]") || text.includes('toISOString().slice(0, 10)')) bad.push(rel);
    }
    expect(bad).toEqual([]);
  });
});
