import { describe, it, expect } from 'vitest';
import { getInvoiceStatusDisplay, invoiceMatchesStatusFilter } from '../invoiceStatusDisplay';

const today = new Date(2026, 11, 8, 12);
const inv = (patch: any) => ({ id: 'i', invoiceNumber: 'I', amount: 1000, status: 'pending', dueDate: '2026-12-01', ...patch } as never);

describe('T6t part-paid past-due invoices keep their partial payment visible', () => {
  it('past due with $400 paid reads OVERDUE, PART PAID and shows under Partial', () => {
    const i = inv({ status: 'partial', paidAmount: 400 });
    expect(getInvoiceStatusDisplay(i, today).statusLabel).toBe('OVERDUE, PART PAID');
    expect(invoiceMatchesStatusFilter(i, 'partial', today)).toBe(true);
    expect(invoiceMatchesStatusFilter(i, 'overdue', today)).toBe(true);
  });
  it('a stored Pending invoice that is past due reads OVERDUE, not PENDING', () => {
    expect(getInvoiceStatusDisplay(inv({}), today).statusLabel).toBe('OVERDUE');
    expect(invoiceMatchesStatusFilter(inv({}), 'pending', today)).toBe(false);
  });
});
