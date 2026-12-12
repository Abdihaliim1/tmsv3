// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
const h = vi.hoisted(() => ({ role: 'admin' }));
vi.mock('../../services/invoicePDF', () => ({ generateInvoicePDF: vi.fn(async () => {}) }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  invoices: [],
  loads: [{ id: 'l1', loadNumber: 'L1', status: 'delivered', customerName: 'Broker B1', rate: 2000, grandTotal: 2000, pickupDate: '2026-12-01', deliveryDate: '2026-12-02' }],
  factoringCompanies: [], updateInvoice: vi.fn(), deleteInvoice: vi.fn(), addInvoice: vi.fn(),
  addFactoringCompany: vi.fn(), updateFactoringCompany: vi.fn(), deleteFactoringCompany: vi.fn(), updateLoad: vi.fn(),
  recordInvoicePayment: vi.fn(), markFactoringFunded: vi.fn(), employees: [], drivers: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName: 'Test Co' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: h.role } }) }));
import Invoices from '../Invoices';

const invoiceButtons = () => screen.queryAllByRole('button').filter(b => /Invoice \/ Resolve|Create Invoice|No Load Invoice/.test(b.textContent || ''));

describe('T6t only roles that may create invoices see the create buttons (L10 hunt bug 3)', () => {
  it('dispatcher: no Create Invoice, Invoice / Resolve or No Load Invoice', () => {
    h.role = 'dispatcher';
    render(<Invoices />);
    expect(screen.getByText('Broker B1')).toBeTruthy(); // the group is still listed
    expect(invoiceButtons()).toHaveLength(0);
    cleanup();
  });
  it('accountant and admin still have them', () => {
    for (const role of ['accountant', 'admin']) {
      h.role = role;
      render(<Invoices />);
      expect(invoiceButtons().length).toBeGreaterThan(0);
      cleanup();
    }
  });
});
