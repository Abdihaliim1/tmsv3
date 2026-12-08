// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  return { day: `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-10` };
});
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [
      { id: 'a', status: 'delivered', miles: 573, originState: 'TX', destState: 'OK', pickupDate: h.day, deliveryDate: h.day },
      { id: 'b', status: 'delivered', miles: 573, originState: 'OK', destState: 'KS', pickupDate: h.day, deliveryDate: h.day },
    ],
    trips: [], trucks: [], drivers: [], employees: [], expenses: [],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co', iftaRates: {} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { StateMilesReport } from '../ReportsCombined';

describe('T6t state rows add up to the total shown (L10: 40,818 vs 40,815)', () => {
  it('TX 286.5 + OK 573 + KS 286.5 shows rows that sum to the 1,146 total', () => {
    render(<StateMilesReport onBack={() => {}} title="IRP - State Miles" />);
    expect(screen.getByText(/Total: 1,146 mi/)).toBeTruthy();
    const rowMiles = ['TX', 'OK', 'KS'].map(st => Number(screen.getByText(st).closest('tr')!.querySelectorAll('td')[2].textContent!.replace(/,/g, '')));
    expect(rowMiles.reduce((a, b) => a + b, 0)).toBe(1146);
  });
});
