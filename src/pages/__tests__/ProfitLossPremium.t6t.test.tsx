// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { previousPeriod, periodPresets, percentChange } from '../../services/reportPeriods';
const h = vi.hoisted(() => {
  const d = new Date();
  const ym = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return { thisDay: `${ym(d.getFullYear(), d.getMonth())}-10`, lastDay: `${ym(prev.getFullYear(), prev.getMonth())}-10` };
});
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id: 'n', loadNumber: 'N1', status: 'delivered', rate: 2000, grandTotal: 2000, deliveryDate: h.thisDay, pickupDate: h.thisDay },
      { id: 'p', loadNumber: 'P1', status: 'delivered', rate: 1000, grandTotal: 1000, deliveryDate: h.lastDay, pickupDate: h.lastDay },
    ],
    drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trucks: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', factoringFeePercent: 2.5, iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';

describe('T6t P&L: quick periods, comparison, print', () => {
  it('previous period: whole months step back by months, other ranges by days', () => {
    expect(previousPeriod('2026-03-01', '2026-03-31')).toEqual({ begin: '2026-02-01', end: '2026-02-28' });
    expect(previousPeriod('2026-04-01', '2026-06-30')).toEqual({ begin: '2026-01-01', end: '2026-03-31' });
    expect(previousPeriod('2026-03-10', '2026-03-16')).toEqual({ begin: '2026-03-03', end: '2026-03-09' });
    expect(periodPresets(new Date(2026, 4, 15)).find(p => p.id === 'lastQuarter')).toMatchObject({ begin: '2026-01-01', end: '2026-03-31' });
    expect(percentChange(2000, 1000)).toBe(100);
    expect(percentChange(5, 0)).toBeNull();
  });
  it('This month preset, generate: revenue $2,000 shows +100% vs last month; Print prints', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Last month' }));
    fireEvent.click(screen.getByRole('button', { name: 'This month' }));
    expect(screen.getByRole('button', { name: 'This month' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByText('Generate Report'));
    const tile = screen.getByText('Total revenue').parentElement!;
    expect(tile.textContent).toContain('$2,000.00');
    expect(tile.textContent).toContain('+100% vs previous period');
    expect(screen.getByText('Net profit').parentElement!.textContent).not.toContain('$-');
    fireEvent.click(screen.getByRole('button', { name: /Print/ }));
    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });
});
