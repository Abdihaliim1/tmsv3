// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const trip = (id: string, num: string) => ({ id, tripNumber: num, type: 'company', status: 'past', pickupDate: '2026-01-20', deliveryDate: '2026-01-21',
  fromCity: 'Austin', fromState: 'TX', toCity: 'Wichita', toState: 'KS', totalMiles: 1000, revenue: 2000, driverPay: 0, plannedLoadIds: [], driverId: 'd1', driverName: 'OD QA' });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [trip('t1', 'OPEN-TRIP'), trip('t2', 'DONE-TRIP')], addTrip: vi.fn(), deleteTrip: vi.fn(), updateTrip: vi.fn(),
  loads: [
    { id: 'l1', loadNumber: 'L-OPEN', tripId: 't1', status: 'dispatched', rate: 2000, fscAmount: 150, grandTotal: 2150, driverTotalGross: 1750 },
    { id: 'l2', loadNumber: 'L-DONE', tripId: 't2', status: 'delivered', rate: 2000, fscAmount: 100, grandTotal: 2100, driverTotalGross: 1500 },
  ],
  dispatchPlannedLoadsToTrip: vi.fn(), drivers: [{ id: 'd1', firstName: 'OD', lastName: 'QA', type: 'Company' }], trucks: [], trailers: [],
  addDriver: vi.fn(), addTruck: vi.fn(), employees: [], plannedLoads: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a1', role: 'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' }, theme: {} }) }));
import Trips from '../Trips';

describe('T6t trip revenue on the list matches its loads (L10 hunt bug 1)', () => {
  it('trip stored at $2,000 with a $2,150 load: tile and rows use the loads ($4,250 total)', () => {
    render(<Trips />);
    expect(document.body.textContent).toContain('$4,250');
    expect(document.body.textContent).not.toContain('$4,000');
  });
});
