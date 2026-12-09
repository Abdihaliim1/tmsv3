// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => ({
  state: {
    loads: [{ id: 'l1', loadNumber: 'L1', status: 'delivered', deliveryDate: '2026-11-10', stateMiles: [{ state: 'TX', miles: 650 }], truckId: 't1', driverId: 'd1' }] as any[],
    expenses: [{ id: 'f1', type: 'fuel', date: '2026-11-11', state: 'TX', gallons: 100, amount: 400, paidBy: 'company', driverId: 'd1' }] as any[],
    drivers: [{ id: 'd1', type: 'Company' }], trucks: [{ id: 't1', ownership: 'owned' }], trips: [] as any[],
  },
  profile: { iftaRateTables: { '2026-Q4': { quarter: 'Q4', year: 2026, rates: { TX: 0.2 }, source: 'test', effectiveDate: '2026-10-01' } } } as any,
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => h.state }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: h.profile }) }));
import IFTAReportPanel from '../IFTAReportPanel';

describe('T6t IFTA filing status at the top', () => {
  it('complete data: Ready to file with the amount', () => {
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    expect(screen.getByRole('status').textContent).toContain('Ready to file: Q4 2026');
  });
  it('a fuel purchase without a state: incomplete, says how many items', () => {
    h.state = { ...h.state, expenses: [{ id: 'f1', type: 'fuel', date: '2026-11-11', gallons: 100, amount: 400, paidBy: 'company', driverId: 'd1' }] };
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    const status = screen.getByRole('status').textContent || '';
    expect(status).toContain('INCOMPLETE - DO NOT FILE');
    expect(status).toMatch(/1 item needs fixing before Q4 2026 can be filed/);
  });
  it('miles but no fuel purchases at all: not ready, says why', () => {
    h.state = { ...h.state, expenses: [] };
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    const status = screen.getByRole('status').textContent || '';
    expect(status).toContain('Not ready yet: no fuel purchases in Q4 2026');
    expect(status).not.toContain('Ready to file');
  });
});
