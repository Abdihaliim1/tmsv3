// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup, within } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'admin' }));
const tms = vi.hoisted(() => ({
  loads: [{ id: 'a', loadNumber: 'OD-12-10', status: 'delivered', rate: 2000, grandTotal: 2000, miles: 1000, pickupDate: '2026-12-09', deliveryDate: '2026-12-10', driverId: 'c1', customerName: 'Broker B1' }],
  drivers: [{ id: 'c1', firstName: 'Chris', lastName: 'One', type: 'Company' }],
  invoices: [], factoringCompanies: [], expenses: [], trucks: [], trailers: [], trips: [], employees: [],
  plannedLoads: [{ id: 'p1', loadNumber: 'PL-1', status: 'planned', currentStep: 1, pickups: [{ city: 'Austin', state: 'TX', date: '2026-12-20' }], deliveries: [{ city: 'Tulsa', state: 'OK', date: '2026-12-21' }], customerName: 'Broker B1', fees: { primaryFee: 1000 } }],
  addPlannedLoad: vi.fn(), updatePlannedLoad: vi.fn(), deletePlannedLoad: vi.fn(), customers: [], addCustomer: vi.fn(),
  dispatchPlannedLoadsToTrip: vi.fn(), setPendingDispatchLoadIds: vi.fn(),
  updateLoad: vi.fn(), addLoad: vi.fn(), linkLoadToTrip: vi.fn(), deleteLoad: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: h.role } }), useOptionalRole: () => h.role }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'T' } }), useOptionalCompany: () => ({ companyProfile: { name: 'T' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
import Loads from '../Loads';
import LoadPlanner from '../LoadPlanner';

const rowButtons = () => {
  fireEvent.click(screen.getByText('All loads'));
  const row = screen.getAllByText('OD-12-10').map(e => e.closest('tr')).find(Boolean)!;
  return within(row).getAllByRole('button').map(b => b.textContent?.trim());
};
const has = (name: RegExp) => screen.queryAllByRole('button', { name }).length > 0;

describe('T6t load buttons follow the database rules (L10 hunt bug 4)', () => {
  it('accountant: View only on loads; no Add Planned Load or Add Trip; planner has no Add, Edit or Delete', () => {
    h.role = 'accountant';
    window.localStorage.clear();
    render(<Loads />);
    expect(rowButtons()).toEqual(['View']);
    expect(has(/Add Planned Load/)).toBe(false);
    expect(has(/^Add Trip$/)).toBe(false);
    cleanup();
    render(<LoadPlanner />);
    expect(has(/Add Planned Load/)).toBe(false);
    expect(screen.queryByRole('button', { name: /^Edit$/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^Delete$/ })).toBeNull();
    cleanup();
  });
  it('dispatcher: View, Edit, Copy (no Delete: only admin deletes)', () => {
    h.role = 'dispatcher';
    window.localStorage.clear();
    render(<Loads />);
    expect(rowButtons()).toEqual(['View', 'Edit', 'Copy']);
    expect(has(/Add Planned Load/)).toBe(true);
    cleanup();
  });
  it('admin: everything', () => {
    h.role = 'admin';
    window.localStorage.clear();
    render(<Loads />);
    expect(rowButtons()).toEqual(['View', 'Edit', 'Copy', 'Delete']);
    cleanup();
    render(<LoadPlanner />);
    expect(has(/Add Planned Load/)).toBe(true);
  });
});
