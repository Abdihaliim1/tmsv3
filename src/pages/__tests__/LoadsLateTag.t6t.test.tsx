// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const tms = vi.hoisted(() => ({
  loads: [
    { id: 'a', loadNumber: 'OD-01-09', status: 'dispatched', rate: 2150, grandTotal: 2150, miles: 1000, pickupDate: '2026-01-29', deliveryDate: '2026-01-30', driverId: 'c1', customerName: 'Customer 1' },
    { id: 'b', loadNumber: 'C1-01-02', status: 'delivered', rate: 1300, grandTotal: 1300, miles: 650, pickupDate: '2026-01-19', deliveryDate: '2026-01-20', driverId: 'c1', customerName: 'Customer 1' },
  ],
  drivers: [{ id: 'c1', firstName: 'Chris', lastName: 'One', type: 'Company', payment: { type: 'per_mile', perMileRate: 0.6 } }],
  invoices: [], factoringCompanies: [], expenses: [], trucks: [], trailers: [], trips: [], employees: [],
  updateLoad: vi.fn(), addLoad: vi.fn(), linkLoadToTrip: vi.fn(), deleteLoad: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'T' } }), useOptionalCompany: () => ({ companyProfile: { name: 'T' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
import Loads from '../Loads';

describe('T6t a past-dated load that is not delivered is marked late', () => {
  it('the dispatched January load says Late: not delivered; the delivered one does not', () => {
    window.sessionStorage.clear();
    window.localStorage.clear();
    render(<Loads />);
    fireEvent.click(screen.getByText('Loads delivered in the past'));
    const row = (n: string) => screen.getAllByText(n).map(e => e.closest('tr')).find(Boolean)!;
    expect(row('OD-01-09').textContent).toContain('Late: not delivered');
    expect(row('C1-01-02').textContent).not.toContain('Late');
  });
});
