// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => {
  const d = new Date();
  const local = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  return { local };
});
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [], drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [],
    expenses: [{ id:'e1', type:'insurance', amount:450, date:h.local, status:'approved', paidBy:'company' }],
    trucks: [
      { id:'t1', number:'101', ownership:'leased', monthlyPayment:1200, leaseStartDate:h.local },
      { id:'t2', number:'102', ownership:'financed', monthlyPayment:900, loanStartDate:h.local },
    ],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name:'Test Co', factoringFeePercent:2.5, iftaRates:{} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));

import { ProfitLossReport } from '../ReportsCombined';

describe('T5i P&L path', () => {
  it('total expenses match the shared Dashboard calculation', async () => {
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    const totals = await screen.findAllByText('$2,550.00');
    expect(totals.length).toBeGreaterThan(0);
  });
});
