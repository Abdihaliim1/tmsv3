// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const tms = vi.hoisted(() => ({
  loads: [{ id: 'x', loadNumber: 'C1-01-99', status: 'cancelled', rate: 2800, grandTotal: 2800, miles: 400, pickupDate: '2026-01-19', deliveryDate: '2026-01-20', driverId: 'c1', customerName: 'Broker B1' }, { id: 'a', loadNumber: 'C1-01-02', status: 'delivered', rate: 1300, grandTotal: 1300, miles: 650, pickupDate: '2026-01-19', deliveryDate: '2026-01-20', driverId: 'c1', customerName: 'Broker B1' }],
  drivers: [{ id: 'c1', firstName: 'Chris', lastName: 'One', type: 'Company', taxType: '1099', payment: { type: 'per_mile', perMileRate: 0.6 } }],
  invoices: [], factoringCompanies: [], expenses: [{ id: 'f1', type: 'fuel', date: '2026-01-15', gallons: 100, amount: 400 }],
  trucks: [], trailers: [], trips: [], employees: [],
  updateLoad: vi.fn(), addLoad: vi.fn(), linkLoadToTrip: vi.fn(), deleteLoad: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
// factorAllLoads off: this test is about RPM and the fuel estimate, not the factoring estimate.
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'T', factorAllLoads: false } }), useOptionalCompany: () => ({ companyProfile: { name: 'T', factorAllLoads: false } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
import Loads from '../Loads';

describe('T6t Loads page profit and RPM columns', () => {
  it('RPM is revenue per mile ($2.00); Profit includes the fuel estimate ($510.00)', () => {
    window.sessionStorage.clear();
    render(<Loads />);
    fireEvent.click(screen.getByText('All loads'));
    const row = screen.getAllByText('C1-01-02').map(e => e.closest('tr')).find(Boolean)!;
    const headers = Array.from(document.querySelectorAll('thead th')).map(th => th.textContent?.trim());
    const cells = Array.from(row.querySelectorAll('td')).map(td => td.textContent?.trim());
    expect(cells[headers.indexOf('RPM')]).toBe('$2.00');
    expect(cells[headers.indexOf('Profit')]).toBe('$510.00'); // 1300 - 390 pay - 400 fuel
  });
  it('a cancelled load shows no profit or RPM', () => {
    render(<Loads />);
    fireEvent.click(screen.getAllByText('All loads')[0]);
    const row = screen.getAllByText('C1-01-99').map(e => e.closest('tr')).find(Boolean)!;
    const headers = Array.from(document.querySelectorAll('thead th')).map(th => th.textContent?.trim());
    const cells = Array.from(row.querySelectorAll('td')).map(td => td.textContent?.trim());
    expect(cells[headers.indexOf('Profit')]).toBe('-');
    expect(cells[headers.indexOf('RPM')]).toBe('-');
  });
});
