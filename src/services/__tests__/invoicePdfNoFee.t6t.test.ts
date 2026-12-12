// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { generateInvoicePDF } from '../invoicePDF';
import { jsPDF } from 'jspdf';

async function render(invoice: any, loads: any[]) {
  let raw = '';
  const api = jsPDF.API as any;
  const origSave = api.save;
  api.save = function () { raw = this.output(); };
  try { await generateInvoicePDF(invoice, loads, { companyName: 'Test Co' } as never, { id: 'f1', name: 'Factor One', address: '1 Factor St', city: 'Dallas', state: 'TX', zipCode: '75001' } as never); }
  finally { api.save = origSave; }
  return Array.from(raw.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)).map(m => m[1].replace(/\\(.)/g, '$1'));
}

describe('T6t the customer invoice does not show the factoring fee', () => {
  it('factored invoice: no fee line, total due is the full $1,885.25, remit-to stays', async () => {
    const t = await render({ id: 'i7', invoiceNumber: 'INV-2026-1007', customerName: 'Broker B1', date: '2026-01-12', dueDate: '2026-02-12',
      amount: 1885.25, factoringFee: 47.13, isFactored: true, status: 'pending', loadIds: ['c103'] },
      [{ id: 'c103', loadNumber: 'C1-01-03', rate: 1727, fscAmount: 158.25, grandTotal: 1885.25 }]);
    expect(t.join(' ')).not.toMatch(/Factoring Fee/);
    expect(t).not.toContain('-$47.13');
    expect(t).toContain('TOTAL DUE:');
    expect(t.filter(s => s === '$1,885.25').length).toBeGreaterThan(0);
    expect(t.join(' ')).toContain('Factor One');
  });
});
