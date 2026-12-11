// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const tms = vi.hoisted(() => ({
  loads: [{ id: 'a', loadNumber: 'O4-01-09', status: 'tonu', rate: 2000, grandTotal: 2000, miles: 1000, pickupDate: '2026-01-29', deliveryDate: '2026-01-30', driverId: 'c1', customerName: 'Customer 1', updatedAt: '2026-12-08T00:00:00.000Z' }],
  drivers: [{ id: 'c1', firstName: 'OD', lastName: 'QA', type: 'Company', payment: { type: 'percentage', percentage: '1' } }],
  invoices: [], factoringCompanies: [], expenses: [], trucks: [], trailers: [], trips: [], employees: [],
  updateLoad: vi.fn(async () => {}), addLoad: vi.fn(), linkLoadToTrip: vi.fn(), deleteLoad: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'T' } }), useOptionalCompany: () => ({ companyProfile: { name: 'T' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
import Loads from '../Loads';

describe('T6t a TONU load with no fee can get its fee in Edit Load (tester: no fee field)', () => {
  it('Edit Load shows a TONU Fee field; saving 250 sends tonuFee 250', async () => {
    window.sessionStorage.clear(); window.localStorage.clear();
    render(<Loads />);
    fireEvent.click(screen.getByText('All loads'));
    const row = screen.getAllByText('O4-01-09').map(e => e.closest('tr')).find(Boolean)!;
    fireEvent.click(row.querySelector('button[title="Edit"]')!);
    const fee = screen.getByLabelText('TONU Fee *') as HTMLInputElement;
    fireEvent.change(fee, { target: { value: '250' } });
    fireEvent.submit(document.querySelector('form')!);
    await waitFor(() => expect(tms.updateLoad).toHaveBeenCalled());
    expect((tms.updateLoad as any).mock.calls[0][1]).toMatchObject({ status: 'tonu', tonuFee: 250, hasTONU: true });
  });
});

it('prefills a stored TONU fee and preserves it when saving a note', async () => {
  const old = tms.loads[0];
  tms.loads[0] = Object.assign({}, old, { tonuFee: 275, hasTONU: true, grandTotal: 275 });
  tms.updateLoad.mockClear();
  try {
    window.sessionStorage.clear();
    render(<Loads />);
    fireEvent.click(screen.getByText('All loads'));
    const row = screen.getAllByText(old.loadNumber).map(e => e.closest('tr')).find(Boolean)!;
    fireEvent.click(row.querySelector('button[title="Edit"]')!);
    const fee = screen.getByLabelText('TONU Fee *') as HTMLInputElement;
    expect(fee.value).toBe('275');
    fireEvent.change(fee.form!.querySelector('textarea')!, { target: { value: 'Broker confirmed' } });
    fireEvent.submit(fee.form!);
    await waitFor(() => expect(tms.updateLoad).toHaveBeenCalledWith('a',
      expect.objectContaining({ notes: 'Broker confirmed', tonuFee: 275, hasTONU: true }), undefined));
    await waitFor(() => expect(screen.queryByLabelText('TONU Fee *')).toBeNull());
  } finally {
    tms.loads[0] = old;
  }
});

it('keeps the corrected TONU fee available after a rejected save', async () => {
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  try {
    tms.updateLoad.mockRejectedValueOnce(new Error('The month is closed.'));
    window.sessionStorage.clear();
    render(<Loads />);
    fireEvent.click(screen.getByText('All loads'));
    const row = screen.getAllByText(tms.loads[0].loadNumber).map(e => e.closest('tr')).find(Boolean)!;
    fireEvent.click(row.querySelector('button[title="Edit"]')!);
    const fee = screen.getByLabelText('TONU Fee *') as HTMLInputElement;
    fireEvent.change(fee, { target: { value: '285' } });
    fireEvent.submit(fee.form!);
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    expect((screen.getByLabelText('TONU Fee *') as HTMLInputElement).value).toBe('285');
  } finally {
    alert.mockRestore();
  }
});
