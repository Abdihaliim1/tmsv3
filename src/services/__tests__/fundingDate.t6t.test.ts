import { describe, it, expect } from 'vitest';
import { askFundingDate, buildMarkLoadFundedPatch, deriveInvoiceFundingFromLoads } from '../factoringFunding';

const now = new Date(2026, 11, 10, 15, 0);
const load = { id: 'l1', loadNumber: 'C1-03-02', status: 'invoiced', rate: 2000, grandTotal: 2000, isFactored: true, invoiceId: 'i1' } as never;
const invoice = { id: 'i1', invoiceNumber: 'INV-2026-1101', amount: 2000, isFactored: true, factoringFeePercent: 2.5, loadIds: ['l1'], status: 'pending', date: '2026-03-03' } as never;

describe('T6t factor funding keeps the real funding date (tester: paid showed Dec 10)', () => {
  it('asks with today filled in; a past date is kept; future, bad format and cancel give nothing', () => {
    let shown = '';
    expect(askFundingDate(undefined, now, (_q, d) => { shown = d; return '2026-03-05'; }, () => {})).toBe('2026-03-05');
    expect(shown).toBe('2026-12-10');
    const warned: string[] = [];
    expect(askFundingDate(undefined, now, () => '2026-12-31', m => warned.push(m))).toBeNull();
    expect(askFundingDate(undefined, now, () => '03/05/2026', m => warned.push(m))).toBeNull();
    expect(askFundingDate(undefined, now, () => '2026-02-30', m => warned.push(m))).toBeNull();
    expect(askFundingDate(undefined, now, () => null, m => warned.push(m))).toBeNull();
    expect(warned).toEqual([
      'The funding date cannot be in the future.',
      'Enter the date as YYYY-MM-DD, for example 2026-03-05.',
      'Enter the date as YYYY-MM-DD, for example 2026-03-05.',
    ]);
  });
  it('keeps a date-only payment when there is no funding timestamp', () => {
    const result = deriveInvoiceFundingFromLoads(invoice, [{
      ...(load as object), factoringStatus: 'funded', paymentReceivedDate: '2026-02-01',
    } as never]);
    expect(result.factorFundedDate).toBe('2026-02-01');
  });
  it('the load is funded on 2026-03-05 at 97.5%, and the invoice shows that day as paid', () => {
    const patch = buildMarkLoadFundedPatch(load, invoice, 2.5, 'Factored-C1-03-02', '2026-03-05');
    expect(patch.paymentReceivedDate).toBe('2026-03-05');
    expect(patch.actualReceived).toBe(1950);
    const d = deriveInvoiceFundingFromLoads(invoice, [{ ...(load as object), ...patch } as never]);
    expect(d.status).toBe('paid');
    expect(d.factorFundedDate).toBe('2026-03-05');
  });
});
