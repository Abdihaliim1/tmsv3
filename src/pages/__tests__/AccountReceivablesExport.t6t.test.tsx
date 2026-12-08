// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  invoices: [
    { id:'i1', invoiceNumber:'INV-1', customerName:'=Acme', amount:1000, paidAmount:400, payments:[{ id:'p', amount:400 }], status:'partial', date:'2026-11-01', dueDate:'2026-12-01', loadIds:[] },
    { id:'i2', invoiceNumber:'INV-2', customerName:'Beta', amount:500, status:'pending', date:'2026-11-02', dueDate:'2099-01-01', loadIds:[] },
  ],
  loads: [], factoringCompanies: [], updateInvoice: vi.fn(), deleteInvoice: vi.fn(),
  addFactoringCompany: vi.fn(), updateFactoringCompany: vi.fn(), deleteFactoringCompany: vi.fn(), updateLoad: vi.fn(),
  recordInvoicePayment: vi.fn(), employees: [], drivers: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid:'u1', role:'accountant' } }) }));
import AccountReceivables from '../AccountReceivables';
describe('T6t AR export', () => {
  it('Export downloads a CSV of the listed invoices with balances, text guarded', async () => {
    const blobs: Blob[] = [];
    (URL as any).createObjectURL = vi.fn((b: Blob) => { blobs.push(b); return 'blob:x'; });
    (URL as any).revokeObjectURL = vi.fn();
    render(<AccountReceivables />);
    fireEvent.click(screen.getByText('Export'));
    await waitFor(() => expect(blobs.length).toBe(1));
    const csv: string = await new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsText(blobs[0]); });
    expect(csv.split('\n')[0]).toContain('Invoice #');
    expect(csv).toContain('"INV-1"');
    expect(csv).toContain(`"'=Acme"`);
    expect(csv).toMatch(/"INV-1".*,1000,400,600/);
  });
});
