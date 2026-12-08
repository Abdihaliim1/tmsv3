// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { generateSettlementPDF } from '../settlementPDF';
import { jsPDF } from 'jspdf';

async function render(settlement: any, payee: any) {
  let raw = '';
  const api = jsPDF.API as any;
  const origSave = api.save;
  api.save = function () { raw = this.output(); };
  try { await generateSettlementPDF(settlement, payee, [], [], { name:'Test' } as never); }
  finally { api.save = origSave; }
  // Uncompressed text operators: (string) Tj
  const texts = Array.from(raw.matchAll(/\(((?:[^()\\]|\\.)*)\)\s*Tj/g)).map(m => m[1].replace(/\\(.)/g, '$1'));
  return texts;
}

const w2 = {
  id:'s', settlementNumber:'ST-1', type:'driver', driverId:'d1', status:'pending', taxType:'w2', periodStart:'2026-10-06', periodEnd:'2026-10-06',
  loads:[{ loadId:'l1', loadNumber:'QAB-4', deliveryDate:'2026-10-06', originCity:'Austin', originState:'TX', destCity:'Tulsa', destState:'OK', companyGross:1950, miles:1001, basePay:600.6, detention:100, layover:50, tonu:0 }],
  loadIds:['l1'], grossPay:750.6, totalDeductions:0, netPay:621.87, deductions:{},
  taxes:{ federal:56.3, state:15.01, socialSecurity:46.54, medicare:10.88, total:128.73 },
};
const driver = { id:'d1', firstName:'QA', lastName:'Wage', type:'Company', taxType:'w2', employeeType:'driver', payment:{ type:'per_mile', perMileRate:0.6 } };

describe('T6t settlement PDF', () => {
  it('load table header is not cut off', async () => {
    const t = await render(w2, driver);
    const headers = t.filter(s => s.startsWith('DRIVER GROSS S'));
    expect(headers.length).toBeGreaterThan(0);
    expect(headers.every(s => s === 'DRIVER GROSS SHARE')).toBe(true);
  });
  it('W-2 taxes and lumper add-back are in the summary so the page adds up to net', async () => {
    const t = await render({ ...w2, lumperReimbursement:150, netPay:771.87 }, driver);
    expect(t).toContain('TAXES WITHHELD');
    expect(t).toContain('$128.73');
    expect(t).toContain('LUMPER REIMBURSEMENT (ADDED)');
    expect(t).toContain('$150.00');
  });
});
