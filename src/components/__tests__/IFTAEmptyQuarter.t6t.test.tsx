// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => ({
  state: {
    loads: [{ id: 'l1', loadNumber: 'L1', status: 'delivered', deliveryDate: '2026-01-10', stateMiles: [{ state: 'TX', miles: 650 }], truckId: 't1', driverId: 'd1' }] as any[],
    expenses: [] as any[], drivers: [{ id: 'd1', type: 'Company' }], trucks: [{ id: 't1', ownership: 'owned' }], trips: [] as any[],
  },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => h.state }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: {} }) }));
import IFTAReportPanel from '../IFTAReportPanel';

describe('T6t IFTA: a quarter with no miles is not "Ready to file"', () => {
  it('Q4 with only January loads says No miles, not Ready to file', () => {
    render(<IFTAReportPanel quarter="Q4" year={2026} />);
    const status = screen.getByRole('status').textContent || '';
    expect(status).toContain('No miles in Q4 2026');
    expect(status).not.toContain('Ready to file');
  });
});
