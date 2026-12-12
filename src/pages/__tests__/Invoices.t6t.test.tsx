// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'dispatcher', updateLoad: vi.fn(async () => {}) }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [{ id:'l1', loadNumber:'L1', status:'invoiced', isFactored:true, invoiceId:'i1', factoringStatus:'submitted', factoringCompanyId:'f1', rate:1000, grandTotal:1000, customerName:'Acme', deliveryDate:'2026-12-01' }],
  invoices: [{ id:'i1', invoiceNumber:'INV-1', customerName:'Acme', amount:1000, status:'pending', date:'2026-12-01', dueDate:'2027-01-30', isFactored:true, factoringCompanyId:'f1', loadIds:['l1'] }],
  factoringCompanies: [{ id:'f1', name:'F', feePercentage:2.5 }],
  factoringTransactions: [{ id:'t1', invoiceId:'i1', feePercentage:2.5 }],
  updateInvoice: vi.fn(), updateLoad: h.updateLoad, updateFactoringTransaction: vi.fn(), markLoadsFunded: vi.fn(),
  deleteInvoice: vi.fn(), addFactoringTransaction: vi.fn(), recordInvoicePayment: vi.fn(), customers: [],
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId:'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'u1', role:h.role } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' } }) }));
import { FactoredLoadsTab, InvoiceList } from '../Invoices';
describe('T6t invoice actions follow role', () => {
  it('dispatcher sees no Hold, Record Payment or Delete', () => {
    h.role = 'dispatcher';
    const a = render(<FactoredLoadsTab />);
    expect(screen.getByText('L1')).toBeTruthy();
    expect(screen.queryByText('Hold (paperwork)')).toBeNull();
    a.unmount();
    render(<InvoiceList onBack={() => {}} />);
    const row = screen.getByText('INV-1').closest('tr')!;
    fireEvent.click(row.querySelector('td:last-child button')!);
    expect(screen.getByText('Download PDF')).toBeTruthy();
    expect(screen.queryByText('Record Payment')).toBeNull();
    expect(screen.queryByText('Delete')).toBeNull();
  });
  it('accountant keeps Hold and Record Payment, admin keeps Delete', () => {
    h.role = 'accountant';
    const a = render(<FactoredLoadsTab />);
    expect(screen.getByText('Hold (paperwork)')).toBeTruthy();
    a.unmount();
    const b = render(<InvoiceList onBack={() => {}} />);
    fireEvent.click(screen.getByText('INV-1').closest('tr')!.querySelector('td:last-child button')!);
    expect(screen.getByText('Record Payment')).toBeTruthy();
    expect(screen.queryByText('Delete')).toBeNull();
    b.unmount();
    h.role = 'admin';
    render(<InvoiceList onBack={() => {}} />);
    fireEvent.click(screen.getByText('INV-1').closest('tr')!.querySelector('td:last-child button')!);
    expect(screen.getByText('Delete')).toBeTruthy();
  });
});
