// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, act } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({ loads: [], trips: [], trucks: [], drivers: [], employees: [], expenses: [], settlements: [], invoices: [], factoringCompanies: [] }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import ReportsCombined from '../ReportsCombined';

const back = () => act(() => {
  window.history.back();
});

describe('T6t Reports: browser Back returns to the report list, and the Back bar shows the report name', () => {
  it('open IRP report, Back bar names it, browser Back goes to the list, Forward reopens it', async () => {
    window.history.replaceState({ page: 'ReportsCombined' }, '');
    render(<ReportsCombined />);
    fireEvent.click(screen.getByText('IRP - State Miles'));
    expect(screen.getByRole('navigation', { name: 'Breadcrumb' }).textContent).toContain('IRP - State Miles');
    expect(window.history.state).toMatchObject({ page: 'ReportsCombined', report: 'irpStateMiles' });
    back();
    await screen.findByText('Access all reports and analytics in one place');
    act(() => { window.history.forward(); });
    await screen.findByRole('navigation', { name: 'Breadcrumb' });
  });
  it('the Back to Reports button also works', () => {
    window.history.replaceState({ page: 'ReportsCombined' }, '');
    render(<ReportsCombined />);
    fireEvent.click(screen.getByText('IRP - State Miles'));
    fireEvent.click(screen.getByRole('button', { name: /Back to Reports/ }));
    expect(screen.getByText('Access all reports and analytics in one place')).toBeTruthy();
  });
});
