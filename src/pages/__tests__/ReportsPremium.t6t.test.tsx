// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  const ym = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  const prev = new Date(d.getFullYear(), d.getMonth() - 1, 1);
  return { thisMonth: ym(d.getFullYear(), d.getMonth()), lastMonth: ym(prev.getFullYear(), prev.getMonth()) };
});
const tms = vi.hoisted(() => ({
  loads: [] as any[], trips: [], trucks: [], employees: [], expenses: [], invoices: [], factoringCompanies: [],
  drivers: [{ id: 'd1', firstName: 'Wendy', lastName: 'Two', type: 'Company' }],
  settlements: [] as any[],
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import ReportsCombined, { StateMilesReport } from '../ReportsCombined';

beforeEach(() => { window.localStorage.clear(); window.history.replaceState({ page: 'ReportsCombined' }, ''); });

describe('T6t reports look and work premium', () => {
  it('monthly report: Last month quick period and Print', () => {
    const print = vi.spyOn(window, 'print').mockImplementation(() => {});
    render(<StateMilesReport onBack={() => {}} title="IRP - State Miles" />);
    fireEvent.click(screen.getByRole('button', { name: 'Last month' }));
    expect((screen.getByLabelText('Month') as HTMLInputElement).value).toBe(h.lastMonth);
    expect(screen.getByRole('button', { name: 'Last month' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: /Print/ }));
    expect(print).toHaveBeenCalledTimes(1);
    print.mockRestore();
  });

  it('settlement report: totals with change against last month', () => {
    tms.loads = [
      { id: 'a', status: 'delivered', deliveryDate: `${h.thisMonth}-05`, pickupDate: `${h.thisMonth}-04`, driverId: 'd1', rate: 1000, grandTotal: 1000 },
      { id: 'b', status: 'delivered', deliveryDate: `${h.lastMonth}-05`, pickupDate: `${h.lastMonth}-04`, driverId: 'd1', rate: 1000, grandTotal: 1000 },
    ];
    tms.settlements = [
      { id: 's1', type: 'driver', driverId: 'd1', driverName: 'Wendy Two', status: 'paid', grossPay: 600, netPay: 500, totalDeductions: 100, loadIds: ['a'], periodStart: `${h.thisMonth}-01`, periodEnd: `${h.thisMonth}-07` },
      { id: 's0', type: 'driver', driverId: 'd1', driverName: 'Wendy Two', status: 'paid', grossPay: 300, netPay: 250, totalDeductions: 50, loadIds: ['b'], periodStart: `${h.lastMonth}-01`, periodEnd: `${h.lastMonth}-07` },
    ];
    render(<ReportsCombined />);
    fireEvent.click(screen.getByText('User Settlements'));
    const totals = screen.getByLabelText('Settlement totals');
    const tile = (label: string) => within(totals).getByText(label).parentElement!.textContent;
    expect(tile('Gross pay')).toContain('$600.00');
    expect(tile('Gross pay')).toContain('+100% vs last month');
    expect(tile('Still to pay')).toContain('$0.00');
  });

  it('report list: find by name, pin to the top, pin is remembered', () => {
    const { unmount } = render(<ReportsCombined />);
    fireEvent.change(screen.getByLabelText('Find a report'), { target: { value: 'ifta' } });
    expect(screen.queryByText('Driver Settlements')).toBeNull();
    expect(screen.getAllByText(/IFTA/).length).toBeGreaterThan(0);
    fireEvent.change(screen.getByLabelText('Find a report'), { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Pin IRP - State Miles' }));
    unmount();
    render(<ReportsCombined />);
    const pinned = screen.getByText('Pinned').closest('div')!.parentElement!;
    expect(within(pinned).getByText('IRP - State Miles')).toBeTruthy();
  });
});
