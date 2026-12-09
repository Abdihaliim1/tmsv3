// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const h = vi.hoisted(() => { const d = new Date(); return { local: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [], drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], trucks: [],
    expenses: [
      { id:'t1', type:'tolls', amount:83.33, date:h.local, status:'approved', paidBy:'company' },
      { id:'t2', type:'tolls', amount:83.33, date:h.local, status:'approved', paidBy:'company' },
      { id:'t3', type:'tolls', amount:83.34, date:h.local, status:'approved', paidBy:'company' },
      { id:'f1', type:'fuel', amount:0.1, date:h.local, status:'approved', paidBy:'company' },
      { id:'f2', type:'fuel', amount:0.2, date:h.local, status:'approved', paidBy:'company' },
    ],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co', factoringFeePercent:2.5, iftaRates:{} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';
describe('T6t P&L spreadsheet amounts are whole cents (L10 bug 10)', () => {
  it('83.33 + 83.33 + 83.34 exports 250 and 0.1 + 0.2 exports 0.3, not 249.99999999999994 or 0.30000000000000004', async () => {
    const blobs: Blob[] = [];
    (URL as any).createObjectURL = vi.fn((b: Blob) => { blobs.push(b); return 'blob:x'; });
    (URL as any).revokeObjectURL = vi.fn();
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    fireEvent.click(await screen.findByText('Export Spreadsheet'));
    await waitFor(() => expect(blobs.length).toBe(1));
    const csv: string = await new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsText(blobs[0]); });
    expect(csv).not.toMatch(/\d\.\d{3,}/);
    expect(csv.split('\n').find(l => /Tolls/i.test(l))!.endsWith(',250')).toBe(true);
    expect(csv.split('\n').find(l => /Fuel/i.test(l) && !/Surcharge/i.test(l))!.endsWith(',0.3')).toBe(true);
  });
});
