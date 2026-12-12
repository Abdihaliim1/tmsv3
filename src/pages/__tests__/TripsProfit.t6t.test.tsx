// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within, cleanup } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  trips: [{ id: 't1', tripNumber: 'OD-01-09-TRIP', type: 'company', status: 'past', pickupDate: '2026-01-29', deliveryDate: '2026-01-30',
    fromCity: 'Austin', fromState: 'TX', toCity: 'Wichita', toState: 'KS', totalMiles: 1000, revenue: 2000, driverPay: 0, plannedLoadIds: [], driverId: 'd1', driverName: 'OD QA' }],
  loads: [{ id: 'l1', loadNumber: 'OD-01-09', tripId: 't1', status: 'dispatched', rate: 2000, fscAmount: 150, hasFSC: true, grandTotal: 2150, miles: 1000,
    driverId: 'd1', driverBasePay: 2000, driverTotalGross: 2000, dispatcherCommissionAmount: 215, dispatcherCommissionRate: 10, dispatcherCommissionType: 'percentage',
    pickupDate: '2026-01-29', deliveryDate: '2026-01-30' }],
  drivers: [{ id: 'd1', firstName: 'OD', lastName: 'QA', type: 'Company', taxType: '1099', payment: { type: 'percentage', percentage: '1', fuelSurcharge: false } }],
  invoices: [], factoringCompanies: [], expenses: [],
  addTrip: vi.fn(), deleteTrip: vi.fn(), updateTrip: vi.fn(), dispatchPlannedLoadsToTrip: vi.fn(), trucks: [], trailers: [],
  addDriver: vi.fn(), addTruck: vi.fn(), employees: [], plannedLoads: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a1', role: h.role } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test', factorAllLoads: true, factoringFeePercent: 2.5 }, theme: {} }) }));
import Trips from '../Trips';

const openView = () => {
  render(<Trips />);
  const row = screen.getAllByRole('row').find(r => (r.textContent || '').includes('OD-01-09-TRIP'))!;
  fireEvent.click(within(row).getAllByText('View')[0]);
};

describe('T6t trip view shows commission, factoring and profit (bug 1, OD-01-09)', () => {
  it('admin: $215 commission, $53.75 factoring (est.), profit -$118.75 in red', () => {
    h.role = 'admin';
    openView();
    expect(screen.getByText('$215.00')).toBeTruthy();
    expect(screen.getByText('Factoring (est.):')).toBeTruthy();
    expect(screen.getByText('$53.75')).toBeTruthy();
    const profit = screen.getByText('-$118.75');
    expect(profit.className).toContain('text-red-600');
    cleanup();
  });
  it('driver role: no profit or commission', () => {
    h.role = 'driver';
    openView();
    expect(screen.queryByText('Profit:')).toBeNull();
    expect(screen.queryByText('Dispatcher Commission:')).toBeNull();
  });
});
