import { describe, it, expect } from 'vitest';
import { getInvoiceStatusDisplay } from '../invoiceStatusDisplay';
import { buildInvoiceSyncFromFactoringTx } from '../factoringFunding';
import { getLoadDispatcherCommissionAmount } from '../businessLogic';
import { exportLoadsToCSV } from '../exportService';
import { csvRowsToObjects } from '../importCsv';
import { LoadStatus } from '../../types';

describe('T6r', () => {
  it('status label stays real with separate hold flag', () => {
    expect(getInvoiceStatusDisplay({ status:'partial', paperworkHold:true } as never)).toEqual({ statusLabel:'PARTIAL', paperworkHold:true });
    expect(getInvoiceStatusDisplay({ status:'pending', paperworkHold:true } as never)).toEqual({ statusLabel:'PENDING', paperworkHold:true });
    expect(getInvoiceStatusDisplay({ status:'paid', paperworkHold:true } as never)).toEqual({ statusLabel:'PAID', paperworkHold:false });
    expect(getInvoiceStatusDisplay({ status:'partial' } as never)).toEqual({ statusLabel:'PARTIAL', paperworkHold:false });
  });
  it('factoring tx sync skips paid invoice and copies fields otherwise', () => {
    const tx = { fundingStatus:'funded', fundedDate:'2026-12-04', customerPaidDate:'2026-12-05', submittedDate:'2026-12-01', feeAmount:62.5, netFundedAmount:2437.5 };
    expect(buildInvoiceSyncFromFactoringTx({ id:'i', status:'paid' } as never, tx)).toBeNull();
    expect(buildInvoiceSyncFromFactoringTx({ id:'i', status:'partial' } as never, tx)).toMatchObject({ fundingStatus:'funded', factorFundedDate:'2026-12-04', factorCustomerPaidDate:'2026-12-05', factorSubmittedDate:'2026-12-01', factoringFee:62.5, netFundedAmount:2437.5 });
  });
  it('TONU dispatcher commission is zero in helper and CSV', () => {
    expect(getLoadDispatcherCommissionAmount({ status:LoadStatus.TONU, dispatcherCommissionAmount:9.2 } as never)).toBe(0);
    expect(getLoadDispatcherCommissionAmount({ status:LoadStatus.Delivered, dispatcherCommissionAmount:9.2 } as never)).toBe(9.2);
    expect(getLoadDispatcherCommissionAmount({ status:LoadStatus.Delivered } as never)).toBe(0);
    const csv = exportLoadsToCSV([{ id:'l1', loadNumber:'L1', status:LoadStatus.TONU, grandTotal:100, driverBasePay:0, dispatcherCommissionAmount:9.2, rate:100 } as never]);
    const row = csvRowsToObjects(csv)[0];
    expect(row['Dispatcher Commission']).toBe('0');
    expect(row['Margin']).toBe('100');
  });
});
