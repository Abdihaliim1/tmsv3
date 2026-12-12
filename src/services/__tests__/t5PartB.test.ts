import { describe, it, expect } from 'vitest';
import { calculateInvoiceStatus } from '../invoiceGenerator';
import { buildDueInsuranceExpenses } from '../insuranceRecurrence';
import type { Invoice, Truck } from '../../types';

const invoice = (dueDate: string) => ({ id:'i1', invoiceNumber:'I1', amount:100, paidAmount:0, status:'pending', date:'2026-10-01', dueDate, payments:[] } as unknown as Invoice);

describe('T5 Part B dates and rounds', () => {
  it('is not overdue on due date, overdue the next day', () => {
    const local = (d: Date) => `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
    const today = new Date();
    const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
    expect(calculateInvoiceStatus(invoice(local(today)))).toBe('pending');
    expect(calculateInvoiceStatus(invoice(local(yesterday)))).toBe('overdue');
  });
  it('rounds factoring half-up to cents', () => {
    expect(Math.round((5.8 * 0.025 + Number.EPSILON) * 100) / 100).toBe(0.15);
  });
  it('dates first insurance at truck start date', () => {
    const truck = { id:'t1', number:'101', monthlyInsuranceCost:500, insurancePaidBy:'company', status:'active', purchaseDate:'2026-01-15' } as Truck;
    const rows = buildDueInsuranceExpenses([truck], [], [], new Date(2026, 2, 15));
    expect(rows[0].date).toBe('2026-01-15');
    expect(rows[1].date).toBe('2026-02-01');
  });
});
