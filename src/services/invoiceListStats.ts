import { Invoice, Load } from '../types';
import { calculateOutstandingBalance } from './paymentService';

export function effectiveInvoiceStatus(invoice: Invoice, today = new Date()): Invoice['status'] {
  if (invoice.status === 'paid' || invoice.status === 'draft') return invoice.status;
  const paid = invoice.paidAmount || 0;
  const due = invoice.dueDate ? new Date(`${String(invoice.dueDate).slice(0, 10)}T23:59:59`) : null;
  const duePast = !!due && !Number.isNaN(due.getTime()) && due.getTime() < today.getTime();
  if (paid < (invoice.amount || 0) && duePast) return 'overdue';
  if (paid > 0 && paid < (invoice.amount || 0)) return 'partial';
  return invoice.status;
}

export function calculateInvoiceListStats(invoices: Invoice[], today = new Date(), loads?: Load[]) {
  const outstanding = (i: Invoice) => (i.isFactored && loads)
    ? calculateOutstandingBalance(i, loads)
    : Math.max(0, (i.amount || 0) - (i.paidAmount || 0));
  const withStatus = invoices.map(i => ({ invoice: i, status: effectiveInvoiceStatus(i, today) }));
  const pending = withStatus.filter(x => x.status === 'pending').reduce((s,x)=>s+outstanding(x.invoice),0);
  const partial = withStatus.filter(x => x.status === 'partial').reduce((s,x)=>s+outstanding(x.invoice),0);
  const draft = withStatus.filter(x => x.status === 'draft').reduce((s,x)=>s+outstanding(x.invoice),0);
  const paid = invoices.reduce((s,i)=>s+(i.paidAmount || (i.status === 'paid' ? i.amount : 0) || 0),0);
  const overdue = withStatus.filter(x => x.status === 'overdue').reduce((s,x)=>s+outstanding(x.invoice),0);
  return { pending: pending + partial, partial, draft, paid, overdue, total: pending + partial + draft + overdue + paid };
}
