// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
// This month: L1 2,300; L5 2,700 incl. 200 broker lumper; L4 TONU bills 250 (fee) + 0.
// P&L revenue = 2,300 + 2,500 + 250 = 5,050. Unit and customer totals must say the same.
const h = vi.hoisted(() => { const d = new Date(); return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-05` }; });
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id: 'L1', loadNumber: 'L1', status: 'delivered', rate: 2000, fscAmount: 200, detentionAmount: 100, miles: 800, deliveryDate: h.day, pickupDate: h.day, driverId: 'C1', truckId: 'T1', truckNumber: '101', customerName: 'Acme' },
      { id: 'L5', loadNumber: 'L5', status: 'delivered', rate: 2500, lumperAmount: 200, lumperPaidBy: 'broker', miles: 900, deliveryDate: h.day, pickupDate: h.day, driverId: 'O1', truckId: 'T9', truckNumber: '901', customerName: 'Beta' },
      { id: 'L4', loadNumber: 'L4', status: 'tonu', rate: 1800, tonuFee: 250, miles: 0, deliveryDate: h.day, pickupDate: h.day, driverId: 'C1', truckId: 'T1', truckNumber: '101', customerName: 'Acme' },
    ],
    drivers: [
      { id: 'C1', firstName: 'C', lastName: '1', type: 'Company', taxType: '1099', payment: { type: 'per_mile', perMileRate: 0.6 } },
      { id: 'O1', firstName: 'O', lastName: '1', type: 'OwnerOperator', payment: { type: 'percentage', percentage: 88 } },
    ],
    trucks: [{ id: 'T1', number: '101', truckNumber: '101' }, { id: 'T9', number: '901', truckNumber: '901', ownership: 'owner_operator' }],
    employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trips: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', factoringFeePercent: 2.5, iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import ReportsCombined, { ProfitLossReport } from '../ReportsCombined';
const money = (t?: string | null) => Number(String(t || '').replace(/[^0-9.-]/g, ''));
const headerTotal = () => money(document.querySelector('.border-b.flex.justify-between .font-bold')?.textContent);

describe('T6t unit and customer reports match the P&L (TONU counted, broker lumper pass-through)', () => {
  it('P&L revenue 5,050', () => {
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    expect(money(screen.getByText('Revenue').closest('tr')!.querySelectorAll('td')[1].textContent)).toBe(5050);
  });
  it('Unit Revenue total 5,050', () => {
    window.history.replaceState({ page: 'ReportsCombined' }, '');
    render(<ReportsCombined />);
    fireEvent.click(screen.getByText('Unit Revenue'));
    expect(headerTotal()).toBe(5050);
  });
  it('Customer Report total 5,050', () => {
    window.history.replaceState({ page: 'ReportsCombined' }, '');
    render(<ReportsCombined />);
    fireEvent.click(screen.getByText('Customer Report'));
    expect(headerTotal()).toBe(5050);
  });
});
