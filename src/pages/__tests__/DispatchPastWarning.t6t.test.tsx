// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const tms = vi.hoisted(() => ({
  loads: [{ id: 'a', loadNumber: 'OD-01-09', status: 'available', rate: 2000, grandTotal: 2150, miles: 1000, pickupDate: '2026-01-29', deliveryDate: '2026-01-30', driverId: 'c1', customerName: 'Customer 1', updatedAt: '2026-12-08T00:00:00.000Z' }],
  drivers: [{ id: 'c1', firstName: 'OD', lastName: 'QA', type: 'Company', payment: { type: 'percentage', percentage: '1' } }],
  invoices: [], factoringCompanies: [], expenses: [], trucks: [], trailers: [], trips: [], employees: [],
  updateLoad: vi.fn(async () => {}), addLoad: vi.fn(), linkLoadToTrip: vi.fn(), deleteLoad: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'T' } }), useOptionalCompany: () => ({ companyProfile: { name: 'T' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
import Loads from '../Loads';
import { pastDeliveryDispatchWarning } from '../../services/loadSearch';

describe('T6t warning before dispatching a load whose delivery date has passed (bug 4)', () => {
  it('the warning text names the earliest past date; none for today or later', () => {
    const now = new Date(2026, 11, 9);
    expect(pastDeliveryDispatchWarning(['2026-01-30', '2026-01-31'], now)).toBe('The delivery date (2026-01-30) has already passed. Dispatch this load anyway?');
    expect(pastDeliveryDispatchWarning(['2026-12-09', '2026-12-20', undefined], now)).toBeNull();
  });
  it('Edit Load: Available to Dispatched on a January load asks first; Cancel keeps it unsaved', async () => {
    window.sessionStorage.clear(); window.localStorage.clear();
    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(false);
    render(<Loads />);
    fireEvent.click(screen.getByText('All loads'));
    const row = screen.getAllByText('OD-01-09').map(e => e.closest('tr')).find(Boolean)!;
    fireEvent.click(row.querySelector('button[title="Edit"]')!);
    const form = document.querySelector('form')!;
    fireEvent.change(form.querySelector('select')!, { target: { value: 'dispatched' } });
    fireEvent.submit(form);
    await waitFor(() => expect(confirmSpy).toHaveBeenCalledWith(expect.stringContaining('2026-01-30')));
    expect(tms.updateLoad).not.toHaveBeenCalled();
    confirmSpy.mockRestore();
  });
});
