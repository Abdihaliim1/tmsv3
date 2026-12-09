// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => ({
  state: {
    loads: [{ id: 'l1', loadNumber: 'L1', status: 'delivered', deliveryDate: '2026-01-10', stateMiles: [{ state: 'TX', miles: 650 }], truckId: 't1', driverId: 'd1' }] as any[],
    expenses: [
      { id: 'ok', type: 'fuel', date: '2026-01-11', state: 'TX', gallons: 100, amount: 350, paidBy: 'company', driverId: 'd1', status: 'pending' },
      { id: 'drv-pending', type: 'fuel', date: '2026-01-12', state: 'TX', gallons: 70, amount: 245, paidBy: 'company', driverId: 'd1', status: 'pending', submittedByDriver: true },
      { id: 'drv-approved', type: 'fuel', date: '2026-01-13', state: 'TX', gallons: 30, amount: 105, paidBy: 'company', driverId: 'd1', status: 'approved', submittedByDriver: true },
      { id: 'rejected', type: 'fuel', date: '2026-01-14', state: 'TX', gallons: 500, amount: 1750, paidBy: 'company', driverId: 'd1', status: 'rejected' },
    ] as any[], drivers: [{ id: 'd1', type: 'Company' }], trucks: [{ id: 't1', ownership: 'owned' }], trips: [] as any[],
  },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => h.state }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: {} }) }));
import IFTAReportPanel from '../IFTAReportPanel';

describe('T6t IFTA counts approved driver fuel reports only, and never rejected fuel (option A)', () => {
  it('Q1: 100 (office entry) + 30 (approved driver report) = 130 tax-paid gallons in TX', () => {
    render(<IFTAReportPanel quarter="Q1" year={2026} />);
    const row = screen.getAllByRole('row').find(r => (r.textContent || '').startsWith('TX'))!;
    const cells = Array.from(row.querySelectorAll('td')).map(td => td.textContent);
    expect(cells[3]).toBe('130');
  });
});
