// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const tms = vi.hoisted(() => ({
  drivers: [], trucks: [], trailers: [], loads: [], expenses: [], employees: [], settlements: [], customers: [], brokers: [], factoringCompanies: [],
  addExpense: vi.fn(), updateExpense: vi.fn(), deleteExpense: vi.fn(),
  addSettlement: vi.fn(), deleteSettlement: vi.fn(), updateSettlement: vi.fn(), markSettlementPaid: vi.fn(), addLoadsToSettlement: vi.fn(),
  addLoad: vi.fn(), updateLoad: vi.fn(), addCustomer: vi.fn(), addBroker: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId:'test-company', isPlatformAdmin:true }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', id:'a1', role:'admin', name:'Admin' } }), useOptionalRole: () => 'admin' }));
const company = vi.hoisted(() => ({ companyProfile:{ name:'Test' }, theme:{} }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => company }));
import Expenses from '../Expenses';
import AddLoadModal from '../../components/AddLoadModal';

describe('T6t dialogs show field errors inside the dialog', () => {
  it('Add Expense: empty save lists the missing fields, no pop-up, nothing saved', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    render(<Expenses />);
    fireEvent.click(screen.getAllByText(/Add Expense/)[0]);
    const dlg = screen.getByRole('dialog');
    fireEvent.submit(dlg.querySelector('form')!);
    const box = within(dlg).getByRole('alert');
    expect(box.textContent).toMatch(/is required/);
    expect(tms.addExpense).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
    expect(within(dlg).getByLabelText('Status').tagName).toBe('SELECT');
    alert.mockRestore();
  });
  it('Add Load: empty save names each missing field and marks it', () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    const onSubmit = vi.fn();
    render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={onSubmit} />);
    fireEvent.submit(document.getElementById('add-load-form')!);
    const box = screen.getByRole('alert');
    expect(box.textContent).toContain('Origin City is required.');
    expect(box.textContent).toContain('Destination City is required.');
    const origin = screen.getByLabelText('Origin City');
    expect(origin.getAttribute('aria-invalid')).toBe('true');
    expect(document.activeElement).toBe(origin);
    expect(onSubmit).not.toHaveBeenCalled();
    expect(alert).not.toHaveBeenCalled();
    alert.mockRestore();
  });
});
