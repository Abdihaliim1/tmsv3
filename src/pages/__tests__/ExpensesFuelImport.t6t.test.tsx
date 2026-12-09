// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor, cleanup } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'accountant', expenses: [] as any[], addExpense: vi.fn(async (e: any) => { h.expenses.push(e); }) }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  drivers: [{ id: 'emp-w', firstName: 'Wendy', lastName: 'Two' }], trucks: [{ id: 't1', number: '101' }], loads: [],
  expenses: h.expenses, addExpense: h.addExpense, updateExpense: vi.fn(), deleteExpense: vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a1', role: h.role } }) }));
import Expenses from '../Expenses';

const CSV = `Transaction Date,Unit,Driver Name,City,State,Product,Qty,Amount,Transaction ID
12/01/2026,101,Wendy Two,Amarillo,TX,ULSD,150.25,520.40,T-1
12/01/2026,101,Wendy Two,Amarillo,TX,DEF,5,19.95,T-2
12/03/2026,101,Wendy Two,Tulsa,OK,Diesel,120,415.00,T-3`;
const pick = (text: string) => {
  const input = screen.getByLabelText(/Statement file/) as HTMLInputElement;
  const file = new File([text], 'efs.csv', { type: 'text/csv' });
  Object.defineProperty(file, 'text', { value: async () => text });
  fireEvent.change(input, { target: { files: [file] } });
};

describe('T6t fuel card import on the Expenses page (option B)', () => {
  it('preview, import 2 diesel lines as approved company fuel with state, gallons and truck; DEF skipped', async () => {
    h.role = 'accountant'; h.expenses.length = 0; h.addExpense.mockClear();
    render(<Expenses />);
    fireEvent.click(screen.getByRole('button', { name: 'Import fuel card' }));
    pick(CSV);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/2 to add · 0 already imported · 1 skipped/));
    fireEvent.click(screen.getByRole('button', { name: 'Import 2 fuel purchases' }));
    await waitFor(() => expect(screen.getByText('Added 2 fuel purchases.')).toBeTruthy());
    expect(h.addExpense).toHaveBeenCalledWith(expect.objectContaining({
      type: 'fuel', status: 'approved', paidBy: 'company', date: '2026-12-01', state: 'TX', gallons: 150.25, amount: 520.4,
      truckId: 't1', driverId: 'emp-w', importKey: 'fuelcard|T-1',
    }));
    cleanup();
  });
  it('the same statement again adds nothing', async () => {
    render(<Expenses />);
    fireEvent.click(screen.getByRole('button', { name: 'Import fuel card' }));
    pick(CSV);
    await waitFor(() => expect(screen.getByRole('status').textContent).toMatch(/0 to add · 2 already imported/));
    expect((screen.getByRole('button', { name: 'Import 0 fuel purchases' }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
  });
  it('viewer has no Import button', () => {
    h.role = 'viewer';
    render(<Expenses />);
    expect(screen.queryByRole('button', { name: 'Import fuel card' })).toBeNull();
  });
});
