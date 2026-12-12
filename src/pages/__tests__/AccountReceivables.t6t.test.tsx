// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const h = vi.hoisted(() => ({ pdf: vi.fn(async () => {}) }));
vi.mock('../../services/invoicePDF', () => ({ generateInvoicePDF: h.pdf }));
const factor = { id:'f1', name:'Test Factor A', feePercentage:2.5, remitAddress:'PO Box 1' };
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  invoices: [{ id:'i1', invoiceNumber:'INV-9', customerName:'Acme', amount:1000, status:'pending', date:'2026-12-01', dueDate:'2027-01-30', isFactored:true, factoringCompanyId:'f1', loadIds:[] }],
  loads: [], factoringCompanies: [factor], updateInvoice: vi.fn(), deleteInvoice: vi.fn(),
  addFactoringCompany: vi.fn(), updateFactoringCompany: vi.fn(), deleteFactoringCompany: vi.fn(), updateLoad: vi.fn(),
  recordInvoicePayment: vi.fn(), markFactoringFunded: vi.fn(), employees: [], drivers: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid:'u1', role:'accountant' } }) }));
import AccountReceivables from '../AccountReceivables';
describe('T6t AR invoice PDF', () => {
  it('passes the factoring company so the PDF shows remit-to', async () => {
    render(<AccountReceivables />);
    const row = screen.getByText('INV-9').closest('tr')!;
    fireEvent.click(row.querySelector('.menu-container button')!);
    fireEvent.click(screen.getByText('Download PDF'));
    await waitFor(() => expect(h.pdf).toHaveBeenCalled());
    expect((h.pdf.mock.calls[0] as unknown[])[3]).toEqual(factor);
  });
});
