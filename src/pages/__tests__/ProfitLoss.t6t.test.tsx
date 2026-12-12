// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({ loads: [], drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], expenses: [], trucks: [] }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co', address1:'12 Main St', address2:'Suite 4', city:'Austin', state:'TX', zip:'78701', factoringFeePercent:2.5, iftaRates:{} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';
describe('T6t P&L header address', () => {
  it('shows the company street address', async () => {
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    expect(await screen.findByText(/12 Main St/)).toBeTruthy();
  });
});
