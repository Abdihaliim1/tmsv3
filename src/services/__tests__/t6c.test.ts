import { describe, it, expect, vi } from 'vitest';
import { inferInvoiceFactoring, isInvoiceFactored } from '../invoiceFactoring';
import { calculatePeriodFinancials } from '../businessLogic';
import { createDispatchBoardInvoice } from '../dispatchInvoice';
import { LoadStatus } from '../../types';
const load = (patch: Record<string, unknown> = {}) => ({ id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:1975, grandTotal:1975, deliveryDate:'2026-11-10', pickupDate:'2026-11-10', factoringCompanyId:'fc1', factoringCompanyName:'Test Factor A', factoringFeePercent:2.5, ...patch } as never);
describe('T6c factoring inference', () => {
  it('copies factoring from a factored load when input omits the flag', () => {
    const out = inferInvoiceFactoring({ loadIds:['l1'] }, [load({ isFactored:true })]);
    expect(out.isFactored).toBe(true);
    expect(out.factoringCompanyId).toBe('fc1');
    expect(out.factoringFeePercent).toBe(2.5);
  });
  it('keeps an explicit false', () => {
    const out = inferInvoiceFactoring({ loadIds:['l1'], isFactored:false }, [load({ isFactored:true })]);
    expect(out.isFactored).toBe(false);
  });
  it('old invoice fallback uses loads', () => {
    expect(isInvoiceFactored({ id:'i1', loadIds:['l1'] } as never, [load({ isFactored:true })])).toBe(true);
    expect(isInvoiceFactored({ id:'i1', loadIds:['l1'] } as never, [load({ isFactored:false })])).toBe(false);
  });
  it('P&L counts covered actual fee once at 49.38', () => {
    const result = calculatePeriodFinancials({
      loads:[load({ isFactored:true })], invoices:[{ id:'i1', loadIds:['l1'], amount:1975, isFactored:true, factoringFee:49.38, factoringFeePercent:2.5 }] as never,
      expenses:[], settlements:[], factoringCompanies:[], drivers:[],
      periodStart:new Date(2026,10,1), periodEnd:new Date(2026,10,30,23,59,59),
    });
    expect(result.factoringFees).toBe(49.38);
  });
});
describe('T6c dispatch invoice paperwork', () => {
  it('blocks missing POD and does not call addInvoice', async () => {
    const addInvoice = vi.fn();
    const r = await createDispatchBoardInvoice({ load: load(), addInvoice, generateInvoiceNumber:()=> 'INV-1' });
    expect(r.created).toBe(false);
    expect(r.message).toMatch(/Missing paperwork: POD, BOL/);
    expect(addInvoice).not.toHaveBeenCalled();
  });
  it('calls addInvoice once with POD and BOL', async () => {
    const addInvoice = vi.fn(async () => {});
    const r = await createDispatchBoardInvoice({ load: load({ documents:[{ type:'POD' }, { type:'BOL' }] }), addInvoice, generateInvoiceNumber:()=> 'INV-1' });
    expect(r.created).toBe(true);
    expect(addInvoice).toHaveBeenCalledTimes(1);
  });
});

describe('T6d dispatch invoice dates', () => {
  it('uses local date and local +30 due date', async () => {
    const addInvoice = vi.fn(async () => {});
    const r = await createDispatchBoardInvoice({
      load: load({ documents:[{ type:'POD' }, { type:'BOL' }] }),
      addInvoice, generateInvoiceNumber:()=> 'INV-1',
      today: new Date(2026, 11, 4, 23, 30),
    });
    expect(r.created).toBe(true);
    const invoice = addInvoice.mock.calls[0][0] as { date:string; dueDate:string };
    expect(invoice.date).toBe('2026-12-04');
    expect(invoice.dueDate).toBe('2027-01-03');
  });
});

import { invoiceFactoringCompanyId } from '../invoiceFactoring';
describe('T6d factoring company fallback', () => {
  it('old invoice gets load company; own wins; unfactored undefined', () => {
    expect(invoiceFactoringCompanyId({ id:'i1', loadIds:['l1'] } as never, [load({ isFactored:true })])).toBe('fc1');
    expect(invoiceFactoringCompanyId({ id:'i2', loadIds:['l1'], factoringCompanyId:'own' } as never, [load({ isFactored:true })])).toBe('own');
    expect(invoiceFactoringCompanyId({ id:'i3', loadIds:['l1'] } as never, [load({ isFactored:false })])).toBeUndefined();
  });
});
