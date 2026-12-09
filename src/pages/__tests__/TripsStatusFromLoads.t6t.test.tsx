// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const trip = (id: string, num: string) => ({ id, tripNumber: num, type: 'company', status: 'past', pickupDate: '2026-01-20', deliveryDate: '2026-01-21',
  fromCity: 'Austin', fromState: 'TX', toCity: 'Wichita', toState: 'KS', totalMiles: 1000, revenue: 2000, driverPay: 0, plannedLoadIds: [], driverId: 'd1', driverName: 'OD QA' });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [trip('t1', 'OPEN-TRIP'), trip('t2', 'DONE-TRIP')], addTrip: vi.fn(), deleteTrip: vi.fn(), updateTrip: vi.fn(),
  loads: [
    { id: 'l1', loadNumber: 'L-OPEN', tripId: 't1', status: 'dispatched', rate: 2000, grandTotal: 2000, driverTotalGross: 1750 },
    { id: 'l2', loadNumber: 'L-DONE', tripId: 't2', status: 'delivered', rate: 2000, grandTotal: 2000, driverTotalGross: 1500 },
  ],
  dispatchPlannedLoadsToTrip: vi.fn(), drivers: [{ id: 'd1', firstName: 'OD', lastName: 'QA', type: 'Company' }], trucks: [], trailers: [],
  addDriver: vi.fn(), addTruck: vi.fn(), employees: [], plannedLoads: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a1', role: 'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' }, theme: {} }) }));
import Trips from '../Trips';

const rowsText = () => screen.queryAllByRole('row').map(r => r.textContent || '').join(' | ');

describe('T6t a trip is completed only when its loads are delivered', () => {
  it('past dates with a dispatched load: not under Past / Completed, shown late under In Progress, driver pay from the load', () => {
    render(<Trips />);
    fireEvent.click(screen.getByRole('button', { name: 'Past / Completed' }));
    expect(rowsText()).toContain('DONE-TRIP');
    expect(rowsText()).not.toContain('OPEN-TRIP');
    fireEvent.click(screen.getByRole('button', { name: 'Today / In Progress' }));
    expect(rowsText()).toContain('OPEN-TRIP');
    expect(rowsText()).toMatch(/late: not delivered/i);
    const row = screen.getAllByRole('row').find(r => (r.textContent || '').includes('OPEN-TRIP'))!;
    fireEvent.click(within(row).getAllByText('View')[0]);
    expect(screen.getByText('$1,750')).toBeTruthy();
  });
});
