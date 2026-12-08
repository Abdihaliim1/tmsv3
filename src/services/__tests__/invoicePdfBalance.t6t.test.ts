// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { generateInvoicePDF } from '../invoicePDF';
import { jsPDF } from 'jspdf';

async function render(invoice: any, loads: any[] = []) {
  let raw = '';
  const api = jsPDF.API as any;
  const origSave = api.save;
  api.save = function () { raw = this.output(); };
  try { await generateInvoicePDF(invoice, loads, { companyName: 'Test Co' } as never); }
  finally { api.save = origSave; }
  return Array.from(raw.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)).map(m => m[1].replace(/\\(.)/g, '$1'));
}
const inv = (patch: any = {}) => ({ id: 'i1', invoiceNumber: 'INV-1', customerName: 'Acme', date: '2026-12-01', dueDate: '2026-12-31', amount: 1000, status: 'partial', isFactored: false, loadIds: [], ...patch });

describe('T6t invoice PDF amount due follows payments', () => {
  it('after a $400 payment the PDF says $600 due and shows the payment', async () => {
    const t = await render(inv({ payments: [{ id: 'p1', amount: 400, date: '2026-12-05' }] }));
    expect(t).toContain('$600.00');
    expect(t).toContain('BALANCE DUE:');
    expect(t).toContain('-$400.00');
    expect(t.filter(s => s === '$1,000.00').length).toBeGreaterThan(0); // subtotal still the full invoice
  });
  it('no payments: TOTAL DUE is the full amount', async () => {
    const t = await render(inv({ status: 'pending' }));
    expect(t).toContain('TOTAL DUE:');
    expect(t).not.toContain('BALANCE DUE:');
  });
});
