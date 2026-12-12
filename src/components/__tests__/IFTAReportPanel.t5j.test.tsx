// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [{ id:'l1', status:'delivered', deliveryDate:'2026-11-15', driverId:'d1', truckId:'t1', stateMiles:[{state:'TX',miles:1000}] }],
  expenses: [{ id:'e1', type:'fuel', date:'2026-11-10', state:'TX', gallons:100, amount:400, paidBy:'company' }],
  drivers: [{ id:'d1', type:'Company' }], trucks: [{ id:'t1', ownership:'owned' }],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: {} }) }));
import IFTAReportPanel from '../IFTAReportPanel';
describe('T5j Quarterly IFTA panel', () => {
  it('shows per-state tax due and Export/Print for chosen quarter', () => {
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.getAllByText('TX').length).toBeGreaterThan(0);
    expect(screen.getByText('Export CSV')).toBeTruthy();
    expect(screen.getByText('Print')).toBeTruthy();
    expect(screen.getByText(/Tax Due/i)).toBeTruthy();
    expect(screen.getByText('Q4 2026')).toBeTruthy();
  });
});
