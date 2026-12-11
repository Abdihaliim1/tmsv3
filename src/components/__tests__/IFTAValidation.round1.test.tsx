// @vitest-environment jsdom
import React from 'react';
import { afterEach, describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { parseFuelCardCsv, toIsoDate } from '../../services/fuelCardImport';
import { readFileSync, readdirSync } from 'node:fs';
import Import from '../../pages/Import';
import FuelCardImport from '../FuelCardImport';
import IFTAReportPanel from '../IFTAReportPanel';

vi.mock('../../lib/firebase', () => ({ db: {} }));
const data = vi.hoisted(() => ({ miles: 600, gallons: 100, rate: 25 }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  drivers: [], trucks: [], trips: [],
  loads: data.miles ? [{ id: 'l', status: 'delivered', deliveryDate: '2026-01-01', stateMiles: [{ state: 'OH', miles: data.miles }] }] : [],
  expenses: data.gallons ? [{ type: 'fuel', date: '2026-01-01', state: 'OH', gallons: data.gallons, status: 'approved' }] : [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({
  companyProfile: { iftaRates: { quarter: 'Q1', year: 2026, rates: { OH: data.rate } } },
}) }));

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('28: IFTA and diesel import validation', () => {
  it('rejects oversized statements before reading the file in either importer', () => {
    const file = new File(['no large allocation needed'], 'huge.csv', { type: 'text/csv' });
    const read = vi.fn(async () => '');
    Object.defineProperties(file, { size: { value: 50 * 1024 * 1024 + 1 }, text: { value: read } });
    const notify = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const { container, unmount } = render(<Import />);
    fireEvent.change(container.querySelector('input[type=file]')!, { target: { files: [file] } });
    expect(notify).toHaveBeenCalledWith(expect.stringMatching(/50 ?MB/));
    expect(screen.queryByText('huge.csv')).toBeNull();
    unmount();
    render(<FuelCardImport onClose={vi.fn()} />);
    fireEvent.change(screen.getByLabelText(/Statement file/), { target: { files: [file] } });
    expect(read).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toMatch(/50 ?MB/);
  });
  it('keeps every diesel line in all twelve annual fuel statements', () => {
    const path = 'QA-DATA/2026/fuel-card/';
    const files = readdirSync(path).filter(name => name.endsWith('.csv'));
    expect(files).toHaveLength(12);
    const parsed = files.map(name => parseFuelCardCsv(readFileSync(path + name, 'utf8')));
    const rows = parsed.flatMap(result => result.rows);
    expect(rows).toHaveLength(902);
    expect(parsed.flatMap(result => result.skipped)).toHaveLength(120);
    expect(rows.reduce((sum, row) => sum + Math.round(row.amount * 100), 0)).toBe(48841251);
    expect(rows.reduce((sum, row) => sum + Math.round(row.gallons * 1000), 0)).toBe(127467543);
  });
  it.each(['2026-13-01', '2026-02-30', '02/29/2026', '04/31/2026', '2026-00-10'])('rejects the impossible date %s', raw => {
    expect(toIsoDate(raw)).toBeNull();
  });
  it('keeps the printed fuel purchase date without a UTC conversion', () => {
    const utc = vi.spyOn(Date.prototype, 'toISOString');
    expect(toIsoDate('2026-03-31T23:50:00-04:00')).toBe('2026-03-31');
    expect(toIsoDate('11/1/26 01:30')).toBe('2026-11-01');
    expect(utc).not.toHaveBeenCalled();
  });
  it('keeps leap dates, diesel purchases and provider formats without a product column', () => {
    expect(toIsoDate('2/29/24 05:12')).toBe('2024-02-29');
    const result = parseFuelCardCsv('Date,State,Qty,Amount\n02/29/2024,OH,100,400');
    expect(result.rows).toHaveLength(1);
  });
  it('separates invalid jurisdictions and uncertain products for review', () => {
    const result = parseFuelCardCsv('Date,State,Product,Qty,Amount\n' + [
      '2026-01-02,ZZ,ULSD,111,430', '2026-01-02,OH,Gasoline,110,420',
      '2026-01-02,OH,Unknown,105,405', '2026-01-02,OH,Diesel #2,100,400',
      '2026-01-02,OH,ULSD,120,420',
    ].join('\n'));
    expect(result.rows.map(r => r.gallons)).toEqual([100, 120]);
    expect(result.skipped.map(r => r.row)).toEqual([2, 3, 4]);
    expect(result.skipped[2].reason).toMatch(/review/i);
  });

  it.each([
    [600, 0, 25, 'Not ready yet'],
    [0, 100, 25, 'No miles'],
    [600, 100, 0, 'INCOMPLETE'],
    [600, 100, 25, 'Ready to file'],
  ] as const)('matches CSV to screen for %i miles and %i gallons with rate %i', async (miles, gallons, rate, status) => {
    Object.assign(data, { miles, gallons, rate });
    const url = vi.fn((_blob: Blob) => 'blob:test');
    vi.stubGlobal('URL', { createObjectURL: url, revokeObjectURL: vi.fn() });
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    render(<IFTAReportPanel quarter="Q1" year={2026} />);
    expect(screen.getByRole('status').textContent).toContain(status);
    fireEvent.click(screen.getByText('Export CSV'));
    const csv = await new Promise<string>(resolve => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.readAsText(url.mock.calls[0][0]);
    });
    if (status === 'Ready to file') {
      expect(csv).not.toContain('INCOMPLETE');
      expect(csv).toContain('"TOTAL",600');
      expect(screen.getByRole('status').textContent).toContain('Total due:');
    } else {
      expect(csv).toContain('INCOMPLETE - DO NOT FILE');
      expect(csv).not.toContain('"TOTAL"');
      expect(screen.queryByText(/Total (due|credit):/)).toBeNull();
    }
  });
});
