import { Invoice } from '../types';
import { effectiveInvoiceStatus } from './invoiceListStats';

/** Paid something, but not all of it. */
export function isPartlyPaid(invoice: Invoice): boolean {
  const paid = Number(invoice.paidAmount) || 0;
  return paid > 0 && paid < (Number(invoice.amount) || 0);
}

/**
 * Badge text from the real status today (a past-due invoice reads Overdue even
 * if the stored status was not updated yet). A past-due invoice that was part
 * paid says so, so the partial payment is not hidden.
 */
export function getInvoiceStatusDisplay(invoice: Invoice, today = new Date()): { statusLabel: string; paperworkHold: boolean } {
  const status = effectiveInvoiceStatus(invoice, today) || 'pending';
  const statusLabel = status === 'overdue' && isPartlyPaid(invoice) ? 'OVERDUE, PART PAID' : String(status).toUpperCase();
  return { statusLabel, paperworkHold: !!invoice.paperworkHold && status !== 'paid' };
}

/** Status filter: Partial also lists past-due invoices that were part paid. */
export function invoiceMatchesStatusFilter(invoice: Invoice, filter: string, today = new Date()): boolean {
  if (!filter) return true;
  const status = effectiveInvoiceStatus(invoice, today);
  if (filter === 'partial') return status === 'partial' || (status === 'overdue' && isPartlyPaid(invoice));
  return status === filter;
}
