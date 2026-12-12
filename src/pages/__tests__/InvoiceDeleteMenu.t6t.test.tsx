// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../../services/invoicePDF', () => ({ generateInvoicePDF: vi.fn(async () => {}) }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  invoices: [
    { id:'i1', invoiceNumber:'INV-OPEN', customerName:'Acme', amount:1000, status:'pending', date:'2026-12-01', dueDate:'2027-01-30', isFactored:false, loadIds:[] },
    { id:'i2', invoiceNumber:'INV-PAID', customerName:'Acme', amount:1000, paidAmount:1000, status:'paid', date:'2026-12-01', dueDate:'2027-01-30', isFactored:false, loadIds:[] },
  ],
  loads: [], factoringCompanies: [], updateInvoice: vi.fn(), deleteInvoice: vi.fn(),
  addFactoringCompany: vi.fn(), updateFactoringCompany: vi.fn(), deleteFactoringCompany: vi.fn(), updateLoad: vi.fn(),
  recordInvoicePayment: vi.fn(), markFactoringFunded: vi.fn(), employees: [], drivers: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid:'u1', role: h.role } }) }));
import AccountReceivables from '../AccountReceivables';
const menuHasDelete = (num: string) => {
  const row = screen.getByText(num).closest('tr')!;
  fireEvent.click(row.querySelector('.menu-container button')!);
  const has = !!screen.queryByText('Delete');
  fireEvent.mouseDown(document.body);
  return has;
};
describe('T6t AR invoice menu Delete', () => {
  it('admin sees Delete on an open invoice but not on a paid one', () => {
    h.role = 'admin';
    render(<AccountReceivables />);
    expect(menuHasDelete('INV-OPEN')).toBe(true);
    expect(menuHasDelete('INV-PAID')).toBe(false);
    cleanup();
  });
  it('accountant never sees Delete (only admin may delete invoices)', () => {
    h.role = 'accountant';
    render(<AccountReceivables />);
    expect(menuHasDelete('INV-OPEN')).toBe(false);
  });
});
