// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
// This month: L1 delivered (800 mi), L2 in transit picked up this month, delivers next month (600 mi),
// L4 TONU (fee 250), L5 with 200 broker lumper. All dispatched by D1.
const h = vi.hoisted(() => {
  const d = new Date();
  const ym = (dt: Date) => `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
  return { day: `${ym(d)}-05`, next: `${ym(new Date(d.getFullYear(), d.getMonth() + 1, 1))}-03` };
});
const D = { dispatcherId: 'D1', dispatcherName: 'Disp One' };
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id: 'L1', loadNumber: 'L1', status: 'delivered', rate: 2000, miles: 800, deliveryDate: h.day, pickupDate: h.day, driverId: 'C1', truckId: 'T1', truckNumber: '101', ...D },
      { id: 'L2', loadNumber: 'L2', status: 'in_transit', rate: 1000, miles: 600, pickupDate: h.day, deliveryDate: h.next, driverId: 'C1', truckId: 'T1', truckNumber: '101', ...D },
      { id: 'L4', loadNumber: 'L4', status: 'tonu', rate: 1800, tonuFee: 250, miles: 0, deliveryDate: h.day, pickupDate: h.day, driverId: 'C1', truckId: 'T1', truckNumber: '101', ...D },
      { id: 'L5', loadNumber: 'L5', status: 'delivered', rate: 2500, lumperAmount: 200, lumperPaidBy: 'broker', miles: 900, deliveryDate: h.day, pickupDate: h.day, driverId: 'C1', truckId: 'T1', truckNumber: '101', ...D },
    ],
    drivers: [{ id: 'C1', firstName: 'C', lastName: '1', type: 'Company', taxType: '1099', payment: { type: 'per_mile', perMileRate: 0.6 } }],
    trucks: [{ id: 'T1', number: '101', truckNumber: '101' }],
    employees: [{ id: 'D1', firstName: 'Disp', lastName: 'One', employeeType: 'dispatcher' }], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trips: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', factoringFeePercent: 2.5, iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import ReportsCombined from '../ReportsCombined';
const money = (t?: string | null) => Number(String(t || '').replace(/[^0-9.-]/g, ''));
const open = (name: string) => { window.history.replaceState({ page: 'ReportsCombined' }, ''); render(<ReportsCombined />); fireEvent.click(screen.getByText(name)); };

describe('T6t miles and dispatcher reports follow the IRP and P&L rules', () => {
  it('Unit Miles counts the in-transit load by pickup date, like IRP: 800 + 600 + 900 = 2,300', () => {
    open('Unit Miles');
    expect(screen.getByText(/2,300 mi/)).toBeTruthy();
  });
  // Owner decision (Dec 2026): the in-transit L2 ($1,000) is not revenue until delivered.
  it('Dispatcher Management revenue: 2,000 + 250 TONU + 2,500 = 4,750 (in-transit L2 and broker lumper left out)', () => {
    open('Dispatcher Management Report');
    const row = screen.getByText('Disp One').closest('tr')!;
    const headers = Array.from(document.querySelectorAll('thead th')).map(t => t.textContent?.trim());
    expect(money(row.querySelectorAll('td')[headers.indexOf('Revenue')].textContent)).toBe(4750);
  });
});
