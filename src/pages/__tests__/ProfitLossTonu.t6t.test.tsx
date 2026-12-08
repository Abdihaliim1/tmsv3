// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => { const d = new Date(); return { local: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id:'l1', loadNumber:'L1', status:'delivered', rate:1000, grandTotal:1000, deliveryDate:h.local, pickupDate:h.local },
      { id:'t1', loadNumber:'T1', status:'tonu', rate:0, tonuFee:250, grandTotal:250, deliveryDate:h.local, pickupDate:h.local },
    ],
    drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trucks: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co', factoringFeePercent:2.5, iftaRates:{} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';
const money = (t: string) => Number(t.replace(/[^0-9.-]/g, ''));
describe('T6t P&L counts a TONU load before it is invoiced', () => {
  it('TONU fee is in Accessory Fees and Revenue', async () => {
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    const cell = (label: string) => money(screen.getByText(label).closest('tr')!.querySelectorAll('td')[1].textContent || '');
    await screen.findByText('Revenue');
    expect(cell('Accessory Fees')).toBe(250);
    expect(cell('Revenue')).toBe(1250);
  });
});
