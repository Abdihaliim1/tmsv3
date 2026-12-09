// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'accountant', updateExpense: vi.fn(async () => {}) }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  drivers: [], trucks: [], loads: [],
  expenses: [{ id: 'r1', date: new Date().toISOString().slice(0, 10), type: 'fuel', description: 'Fuel Tulsa, OK (driver report)', amount: 520.4, status: 'pending', submittedByDriver: true, category: 'fuel', paidBy: 'company', state: 'OK', gallons: 150, driverId: 'emp-drv', driverName: 'Wendy Two' }],
  addExpense: vi.fn(), updateExpense: h.updateExpense, deleteExpense: vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'a1', role: h.role } }) }));
import Expenses from '../Expenses';

describe('T6t driver fuel reports are approved on the Expenses page (option A)', () => {
  it('accountant sees Driver report and approves it', () => {
    h.role = 'accountant';
    render(<Expenses />);
    expect(screen.getByText('Driver report')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Approve' }));
    expect(h.updateExpense).toHaveBeenCalledWith('r1', { status: 'approved' });
    cleanup();
  });
  it('dispatcher sees the report but cannot approve (database rules: admin and accountant)', () => {
    h.role = 'dispatcher';
    render(<Expenses />);
    expect(screen.getByText('Driver report')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull();
  });
});
