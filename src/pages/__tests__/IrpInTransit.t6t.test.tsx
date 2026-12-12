// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  const ym = (y: number, m: number) => `${y}-${String(m + 1).padStart(2, '0')}`;
  const next = new Date(d.getFullYear(), d.getMonth() + 1, 1);
  return { pickup: `${ym(d.getFullYear(), d.getMonth())}-15`, delivery: `${ym(next.getFullYear(), next.getMonth())}-02` };
});
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id: 'l1', loadNumber: 'L1', status: 'in_transit', miles: 600, originState: 'TX', destState: 'TX', pickupDate: h.pickup, deliveryDate: h.delivery },
      { id: 'l2', loadNumber: 'L2', status: 'delivered', miles: 400, originState: 'OK', destState: 'OK', pickupDate: h.pickup, deliveryDate: h.delivery },
    ],
    trips: [], trucks: [], drivers: [], employees: [], expenses: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { StateMilesReport } from '../ReportsCombined';

describe('T6t IRP files an In Transit load by pickup date (owner rule)', () => {
  it('in transit load picked up this month, delivering next month, is in this month', () => {
    render(<StateMilesReport onBack={() => {}} title="IRP - State Miles" />);
    expect(screen.getByText('TX')).toBeTruthy();
    // a delivered load still files by its delivery date (next month)
    expect(screen.queryByText('OK')).toBeNull();
  });
});
