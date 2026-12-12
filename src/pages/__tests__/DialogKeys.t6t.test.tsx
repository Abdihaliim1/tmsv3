// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  drivers: [], trucks: [], trailers: [], loads: [], expenses: [], employees: [], settlements: [], customers: [], brokers: [], factoringCompanies: [],
  addExpense: vi.fn(), updateExpense: vi.fn(), deleteExpense: vi.fn(),
  addSettlement: vi.fn(), deleteSettlement: vi.fn(), updateSettlement: vi.fn(), markSettlementPaid: vi.fn(), addLoadsToSettlement: vi.fn(),
  addLoad: vi.fn(), updateLoad: vi.fn(), addCustomer: vi.fn(), addBroker: vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId:'test-company', isPlatformAdmin:true }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', id:'a1', role:'admin', name:'Admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' }, theme:{} }) }));
import Expenses from '../Expenses';
import Settlements from '../Settlements';
const esc = () => fireEvent.keyDown(document, { key: 'Escape' });
describe('T6t main dialogs work from the keyboard', () => {
  it('Add Expense: dialog role, focus inside, Escape closes', () => {
    render(<Expenses />);
    fireEvent.click(screen.getAllByText(/Add Expense/)[0]);
    const dlg = screen.getByRole('dialog');
    expect(dlg.getAttribute('aria-modal')).toBe('true');
    expect(dlg.contains(document.activeElement)).toBe(true);
    esc();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
  it('Generate Settlement: Tab stays inside, Escape closes', () => {
    render(<Settlements />);
    fireEvent.click(screen.getAllByText('Generate Settlement')[0]);
    const dlg = screen.getByRole('dialog');
    const focusables = dlg.querySelectorAll<HTMLElement>('button:not([disabled]), input:not([disabled]), select:not([disabled])');
    (focusables[focusables.length - 1]).focus();
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(document.activeElement).toBe(focusables[0]);
    esc();
    expect(screen.queryByRole('dialog')).toBeNull();
  });
});
