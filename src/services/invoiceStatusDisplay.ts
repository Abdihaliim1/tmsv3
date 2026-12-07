import { Invoice } from '../types';
export function getInvoiceStatusDisplay(invoice: Invoice): { statusLabel: string; paperworkHold: boolean } {
  const statusLabel = String(invoice.status || 'pending').toUpperCase();
  return { statusLabel, paperworkHold: !!invoice.paperworkHold && invoice.status !== 'paid' };
}
