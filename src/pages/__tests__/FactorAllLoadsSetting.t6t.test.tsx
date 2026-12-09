// @vitest-environment jsdom
/* eslint-disable @typescript-eslint/no-explicit-any */
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-05`, profile: { companyName: 'Test Co', factoringFeePercent: 2.5, iftaRates: {}, factorAllLoads: false } as any };
});
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [{ id: 'L1', loadNumber: 'L1', status: 'delivered', rate: 2000, miles: 800, deliveryDate: h.day, pickupDate: h.day }],
    drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trucks: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: h.profile }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';
const money = (t?: string | null) => Number(String(t || '').replace(/[^0-9.-]/g, ''));
const fee = () => money(screen.getByText(/^Factoring Fees/).closest('tr')!.querySelectorAll('td')[1].textContent);

describe('T6t P&L follows the "We factor every load" setting', () => {
  it('off: a load not factored has no factoring fee', () => {
    h.profile.factorAllLoads = false;
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    expect(fee()).toBe(0);
  });
  it('on: the 2.5% estimate (50.00) is shown', () => {
    h.profile.factorAllLoads = true;
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    expect(fee()).toBe(50);
  });
});
