import { Invoice } from '../types';
export function calculateInvoiceListStats(invoices: Invoice[]) {
  const outstanding = (i: Invoice) => Math.max(0, (i.amount || 0) - (i.paidAmount || 0));
  const openStatuses = new Set(['pending','partial','overdue','draft']);
  const pending = invoices.filter(i => openStatuses.has(i.status)).reduce((s,i)=>s+outstanding(i),0);
  const partial = invoices.filter(i => i.status === 'partial').reduce((s,i)=>s+outstanding(i),0);
  const draft = invoices.filter(i => i.status === 'draft').reduce((s,i)=>s+outstanding(i),0);
  const paid = invoices.reduce((s,i)=>s+(i.paidAmount || (i.status === 'paid' ? i.amount : 0) || 0),0);
  const overdue = invoices.filter(i => i.status === 'overdue').reduce((s,i)=>s+outstanding(i),0);
  return { pending: pending - draft, partial, draft, paid, overdue, total: pending + paid };
}
