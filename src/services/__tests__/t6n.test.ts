import { describe, it, expect, vi } from 'vitest';
import { buildSettlementEarningsLines, calculatePdfGrossShareRow, generateSettlementPDF } from '../settlementPDF';
import { buildFactoringTransactionPatch } from '../factoringFunding';
import { jsPDF } from 'jspdf';
process.env.TZ = 'America/New_York';

describe('T6n PDF gross and factoring tx', () => {
  it('per-mile snapshot gross is 400 with base and detention lines', () => {
    const row = { basePay:300, detention:100, layover:0, tonu:0, payBase:300, payDetention:100 };
    expect(calculatePdfGrossShareRow(row, false)).toBe(400);
    const lines = buildSettlementEarningsLines([row], 400);
    expect(lines).toEqual([{ description:'Base pay', amount:300 }, { description:'Detention', amount:100 }]);
  });
  it('Walter stays 500; dispatcher fallback label', () => {
    expect(calculatePdfGrossShareRow({ basePay:500 }, false)).toBe(500);
    expect(buildSettlementEarningsLines([{ basePay:1000 }], 1000, 'Dispatch commission')).toEqual([{ description:'Dispatch commission', amount:1000 }]);
  });
  it('factoring transaction is not funded until all loads funded', () => {
    vi.useFakeTimers({ toFake:['Date'] });
    vi.setSystemTime(new Date('2026-12-05T04:30:00Z'));
    try {
      const invoice = { id:'i1', loadIds:['a','b'], isFactored:true, amount:2000, factoringFee:50, status:'pending' } as never;
      const one = buildFactoringTransactionPatch(invoice, [{ id:'a', factoringStatus:'funded', fundedAt:'2026-12-05T04:30:00Z', paymentReceivedDate:'2026-12-04', isFactored:true }, { id:'b', factoringStatus:'submitted' }] as never);
      expect(one.fundingStatus).not.toBe('funded');
      const both = buildFactoringTransactionPatch(invoice, [{ id:'a', factoringStatus:'funded', fundedAt:'2026-12-05T04:30:00Z', paymentReceivedDate:'2026-12-04', isFactored:true }, { id:'b', factoringStatus:'funded', fundedAt:'2026-12-05T04:30:00Z', paymentReceivedDate:'2026-12-04', isFactored:true }] as never);
      expect(both.fundingStatus).toBe('funded');
      expect(both.fundedDate).toBe('2026-12-04');
    } finally { vi.useRealTimers(); }
  });
});

it('generates per-mile Letter PDF with DETENTION and 400', async () => {
  let raw = '';
  const original = (jsPDF.API as any).save;
  (jsPDF.API as any).save = function () { raw = Buffer.from(this.output('arraybuffer')).toString('latin1'); };
  try {
    const snapshot = { loadId:'l1', loadNumber:'L1', basePay:300, detention:100, layover:0, tonu:0, payBase:300, payDetention:100, payLayover:0, payTonu:0, companyGross:1000, deliveryDate:'2026-12-04' };
    const settlement = { id:'s1', settlementNumber:'ST-1', type:'driver', driverId:'d1', status:'pending', periodStart:'2026-12-01', periodEnd:'2026-12-07', loadIds:['l1'], loads:[snapshot], grossPay:400, netPay:400, lumperReimbursement:0, totalDeductions:0, taxes:{federal:0,state:0,socialSecurity:0,medicare:0,total:0}, deductions:{}, recoveredExpenses:[] } as never;
    const payee = { id:'d1', firstName:'Per', lastName:'Mile', employeeType:'driver', type:'Company', payment:{type:'per_mile',perMileRate:0.6} } as never;
    const company = { name:'Test Co', address1:'1 Main', city:'Austin', state:'TX', zip:'78701', phone:'1' } as never;
    await generateSettlementPDF(settlement, payee, [] as never, [] as never, company);
    expect(raw).toContain('DETENTION');
    expect(raw).toContain('400.00');
    const doc = new jsPDF({ unit:'pt', format:'letter' });
    expect(doc.internal.pageSize.getWidth()).toBe(612);
    expect(doc.internal.pageSize.getHeight()).toBe(792);
  } finally { (jsPDF.API as any).save = original; }
});
