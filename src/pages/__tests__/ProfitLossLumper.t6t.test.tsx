// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => { const d = new Date(); return { local: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [{ id:'l1', loadNumber:'L1', status:'delivered', rate:1000, lumperAmount:200, lumperPaidBy:'broker', grandTotal:1200, deliveryDate:h.local, pickupDate:h.local }],
    drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trucks: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co', factoringFeePercent:2.5, iftaRates:{} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';
const money = (t: string) => Number(t.replace(/[^0-9.-]/g, ''));
describe('T6t P&L income lines add up with broker lumper', () => {
  it('shows the broker lumper pass-through so lines equal Revenue', async () => {
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    const cell = (label: string) => money(screen.getByText(label).closest('tr')!.querySelectorAll('td')[1].textContent || '');
    await screen.findByText('Revenue');
    const lumper = screen.getByText(/Less broker-paid lumper/).closest('tr')!.querySelectorAll('td')[1].textContent || '';
    const sum = cell('Primary Fees') + cell('Fuel Surcharge') + cell('Accessory Fees') - Math.abs(money(lumper));
    expect(sum).toBe(cell('Revenue'));
    expect(cell('Revenue')).toBe(1000);
  });
});
