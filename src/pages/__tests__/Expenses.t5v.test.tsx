// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  drivers: [], trucks: [], loads: [],
  expenses: [{ id:'e1', date:new Date().toISOString().slice(0,10), type:'fuel', description:'Diesel', amount:80, status:'approved', receipt:'', category:'fuel', vendor:'Pilot', paidBy:'company', state:'TX', gallons:20, driverId:'', truckId:'', loadId:'' }],
  addExpense:vi.fn(), updateExpense:vi.fn(), deleteExpense:vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId:'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', role:'admin' } }) }));
import Expenses from '../Expenses';
describe('T5v expense edit prefill', () => {
  it('shows TX and 20 gallons', () => {
    render(<Expenses />);
    fireEvent.click(screen.getByLabelText('Actions for expense Diesel'));
    fireEvent.click(screen.getByText('Edit'));
    expect((screen.getByPlaceholderText('TX') as HTMLInputElement).value).toBe('TX');
    expect((screen.getByPlaceholderText('0.000') as HTMLInputElement).value).toBe('20');
  });
});
