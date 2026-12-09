// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const pl = (id: string, num: string, status: string) => ({ id, systemLoadNumber: num, customLoadNumber: num, status, currentStep: 1, pickups: [{ pickupDate: '2026-01-09', shipper: { city: 'Austin', state: 'TX' } }], deliveries: [{ deliveryDate: '2026-01-10', consignee: { city: 'Wichita', state: 'KS' } }], customer: { name: 'Customer 1' } });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  plannedLoads: [pl('p1', 'OD-01-09', 'dispatched'), pl('p2', 'C1-01-09', 'invoiced')],
  addPlannedLoad: vi.fn(), updatePlannedLoad: vi.fn(), deletePlannedLoad: vi.fn(),
  drivers: [], trucks: [], trailers: [], employees: [], customers: [], addCustomer: vi.fn(),
  dispatchPlannedLoadsToTrip: vi.fn(), setPendingDispatchLoadIds: vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a1', role: 'accountant' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' } }) }));
import LoadPlanner from '../LoadPlanner';

describe('T6t Load Planner is not a blank page when every planned load is dispatched (owner item 6)', () => {
  it('accountant: explains the 2 dispatched loads, and Show dispatched lists them read only', () => {
    render(<LoadPlanner />);
    expect(screen.getByText('No loads waiting to be dispatched')).toBeTruthy();
    expect(screen.getByText(/2 planned loads were already dispatched/)).toBeTruthy();
    expect(screen.queryByText(/Create your first planned load/)).toBeNull();
    fireEvent.click(screen.getByLabelText(/Show dispatched \(2\)/));
    expect(screen.getByText('OD-01-09')).toBeTruthy();
    expect(screen.getByText('C1-01-09')).toBeTruthy();
    expect(screen.queryByRole('button', { name: /^Edit$/ })).toBeNull();
    expect(screen.getAllByRole('button', { name: /^View$/ })).toHaveLength(2);
  });
});
