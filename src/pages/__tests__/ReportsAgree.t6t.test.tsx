// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
// Same January data in every report: revenue must agree everywhere.
// L1: 2,000 + 200 FSC + 100 detention = 2,300. L5 (owner operator): 2,500 + 200 broker lumper = 2,700.
// Revenue (broker lumper is pass-through) = 2,300 + 2,700 - 200 = 4,800. Two loads: 2,400 per load.
const h = vi.hoisted(() => ({ y: new Date().getFullYear() }));
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id: 'L1', loadNumber: 'L1', status: 'delivered', rate: 2000, fscAmount: 200, detentionAmount: 100, miles: 800, deliveryDate: `${h.y}-01-10`, pickupDate: `${h.y}-01-09`, driverId: 'C1' },
      { id: 'L5', loadNumber: 'L5', status: 'delivered', rate: 2500, lumperAmount: 200, lumperPaidBy: 'broker', miles: 900, deliveryDate: `${h.y}-01-12`, pickupDate: `${h.y}-01-11`, driverId: 'O1' },
    ],
    drivers: [
      { id: 'C1', firstName: 'C', lastName: '1', type: 'Company', taxType: '1099', payment: { type: 'per_mile', perMileRate: 0.6 } },
      { id: 'O1', firstName: 'O', lastName: '1', type: 'OwnerOperator', payment: { type: 'percentage', percentage: 88 } },
    ],
    employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trucks: [], trips: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', factoringFeePercent: 2.5, iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport, CompanyOverviewReport, TaxReport } from '../ReportsCombined';

const money = (t?: string | null) => Number(String(t || '').replace(/[^0-9.-]/g, ''));

describe('T6t reports agree with each other for the same month', () => {
  it('P&L revenue is 4,800', () => {
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText(/Begin date/), { target: { value: `${h.y}-01-01` } });
    fireEvent.change(screen.getByLabelText(/End date/), { target: { value: `${h.y}-01-31` } });
    fireEvent.click(screen.getByText('Generate Report'));
    expect(money(screen.getByText('Revenue').closest('tr')!.querySelectorAll('td')[1].textContent)).toBe(4800);
  });
  it('Tax report gross revenue is 4,800', () => {
    render(<TaxReport onBack={() => {}} />);
    fireEvent.change(screen.getByLabelText('Month'), { target: { value: `${h.y}-01` } });
    expect(money(screen.getByText('Gross Revenue').nextElementSibling?.textContent)).toBe(4800);
  });
  it('Company Overview average revenue per load is 2,400 (was 2,500: broker lumper counted)', () => {
    render(<CompanyOverviewReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    expect(money(screen.getByText('Avg Revenue/Load').nextElementSibling?.textContent)).toBe(2400);
    // 4,800 / 1,700 miles = 2.82
    expect(money(screen.getByText('Revenue/Mile').nextElementSibling?.textContent)).toBe(2.82);
  });
});
