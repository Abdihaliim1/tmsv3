import { describe, it, expect } from 'vitest';
import { calculateSettlementTaxes } from '../settlementRulesT2';
describe('T5m W-2 tax rounding', () => {
  it('350', () => {
    const t = calculateSettlementTaxes(350, 'w2', 'Company');
    expect([t.federal,t.state,t.socialSecurity,t.medicare,t.total]).toEqual([26.25,7,21.70,5.08,60.03]);
  });
  it('485.60', () => {
    const t = calculateSettlementTaxes(485.60, 'w2', 'Company');
    expect([t.federal,t.state,t.socialSecurity,t.medicare]).toEqual([36.42,9.71,30.11,7.04]);
  });
});

import { getDispatcherCommissionBaseAmount, resolveDispatcherCommission } from '../businessLogic';
import { buildSettlementTotals } from '../settlementRulesT2';
import { calculateInvoiceListStats } from '../invoiceListStats';
import { settlementTypeLabel } from '../settlementPDF';
import { mapImportColumns } from '../importCsv';
import { calculateIFTAReturn } from '../iftaService';
import { defaultIFTARates } from '../iftaRates';

describe('T5m commission/invoice/import', () => {
  const dispatcher = { id:'d1', firstName:'D', lastName:'D', defaultCommissionType:'percentage', defaultCommissionRate:3, commissionBase:'gross' } as never;
  const load = { id:'l1', loadNumber:'L1', rate:3000, fscAmount:100, detentionAmount:250 } as never;
  it('commission base excludes detention', () => {
    expect(getDispatcherCommissionBaseAmount(load, dispatcher).amount).toBe(3100);
    expect(resolveDispatcherCommission(load, dispatcher).amount).toBe(93);
    const totals = buildSettlementTotals({ type:'dispatcher', dispatcher, loads:[load], manualDeductions:{} } as never);
    expect(totals.grossPay).toBe(93);
  });
  it('dispatcher PDF label', () => {
    expect(settlementTypeLabel({ type:'dispatcher' }, null)).toContain('Dispatcher');
  });
  it('partial invoice pending/paid summary', () => {
    const stats = calculateInvoiceListStats([{ id:'i1', status:'partial', amount:3350, paidAmount:1000 }] as never);
    expect(stats.pending).toBe(2350);
    expect(stats.paid).toBe(1000);
  });
  it('maps columns exactly/longest', () => {
    const fields = {
      originCity:['originCity','origin'], originState:['originState','originstate'],
      destCity:['destCity','dest'], destState:['destState','deststate'],
      pickupDate:['pickupDate'], deliveryDate:['deliveryDate'], status:['status'],
    };
    const map = mapImportColumns(['originCity','originState','destCity','destState','pickupDate','deliveryDate'], fields);
    expect(map).toEqual({ originCity:'originCity', originState:'originState', destCity:'destCity', destState:'destState', pickupDate:'pickupDate', deliveryDate:'deliveryDate' });
  });
  it('IFTA warns on fuel with no state or gallons', () => {
    const report = calculateIFTAReturn({ quarter:'Q4', year:2026, rates:defaultIFTARates(),
      stateMiles:[], fuelPurchases:[{ date:'2026-11-01', state:'', gallons:0 }] } as never);
    expect(report.warnings.join(' ')).toMatch(/no state or gallons/i);
  });
});
