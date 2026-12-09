// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const h = vi.hoisted(() => ({ addExpense: vi.fn(async () => {}), expenses: [] as any[] }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  employees: [{ id: 'emp-drv', firstName: 'Wendy', lastName: 'Two', type: 'Company', linkedUserId: 'drv-uid', currentTruckId: 't1' }],
  trucks: [{ id: 't1', number: '101' }],
  expenses: h.expenses,
  addExpense: h.addExpense,
}) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'drv-uid', role: 'driver' } }) }));
vi.mock('../../lib/firebase', () => ({ storage: {} }));
import DriverFuelReport, { validateDriverFuelReport } from '../DriverFuelReport';

describe('T6t a driver reports a fuel stop (option A)', () => {
  it('checks the entry: 2-letter state, gallons 0 to 400, amount 0 to 3,000', () => {
    const ok = { date: '2026-12-08', state: 'TX', gallons: '150', amount: '520.40' };
    expect(validateDriverFuelReport(ok)).toBeNull();
    expect(validateDriverFuelReport({ ...ok, state: 'Texas' })).toMatch(/2 letters/);
    expect(validateDriverFuelReport({ ...ok, gallons: '5000' })).toMatch(/Gallons/);
    expect(validateDriverFuelReport({ ...ok, amount: '0' })).toMatch(/Amount/);
  });
  it('sends a pending fuel expense marked as a driver report, for this driver and truck', async () => {
    render(<DriverFuelReport />);
    fireEvent.click(screen.getByRole('button', { name: /Report a fuel stop/ }));
    fireEvent.change(screen.getByPlaceholderText('TX'), { target: { value: 'ok' } });
    fireEvent.change(screen.getByPlaceholderText('Amarillo'), { target: { value: 'Tulsa' } });
    fireEvent.change(screen.getByLabelText('Gallons'), { target: { value: '150' } });
    fireEvent.change(screen.getByLabelText('Amount ($)'), { target: { value: '520.40' } });
    fireEvent.click(screen.getByRole('button', { name: 'Send for approval' }));
    await waitFor(() => expect(h.addExpense).toHaveBeenCalledTimes(1));
    expect(h.addExpense).toHaveBeenCalledWith(expect.objectContaining({
      type: 'fuel', state: 'OK', gallons: 150, amount: 520.4, status: 'pending', submittedByDriver: true,
      driverId: 'emp-drv', truckId: 't1', truckNumber: '101', paidBy: 'company',
    }));
  });
  it('shows the driver their reports with the approval status', () => {
    h.expenses.push({ id: 'x', type: 'fuel', driverId: 'emp-drv', submittedByDriver: true, date: '2026-12-08', state: 'TX', gallons: 150, amount: 520, status: 'pending' });
    render(<DriverFuelReport />);
    expect(screen.getByText('Waiting for approval')).toBeTruthy();
  });
});
