// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { generateInvoicePDF } from '../invoicePDF';
import { jsPDF } from 'jspdf';

async function render(invoice: any, loads: any[]) {
  let raw = '';
  const api = jsPDF.API as any;
  const origSave = api.save;
  api.save = function () { raw = this.output(); };
  try { await generateInvoicePDF(invoice, loads, { companyName: 'Test Co' } as never); }
  finally { api.save = origSave; }
  return Array.from(raw.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)).map(m => m[1].replace(/\\(.)/g, '$1'));
}

describe('T6t factored invoice PDF after $40 and $60 payments (L10 INV-2026-1001)', () => {
  it('shows Payments Received $100 and Balance Due $1,711', async () => {
    const loads = [{ id: 'c102', loadNumber: 'C1-01-02', rate: 1668, fscAmount: 143, grandTotal: 1811, factoringStatus: 'submitted' }];
    const t = await render({
      id: 'i1', invoiceNumber: 'INV-2026-1001', customerName: 'Broker B1', date: '2026-01-10', dueDate: '2026-02-10',
      amount: 1811, status: 'partial', isFactored: true, loadIds: ['c102'], paidAmount: 100,
      payments: [{ id: 'p1', amount: 40, date: '2026-01-12' }, { id: 'p2', amount: 60, date: '2026-01-14' }],
    }, loads);
    expect(t).toContain('-$100.00');
    expect(t).toContain('BALANCE DUE:');
    expect(t).toContain('$1,711.00');
  });
});
