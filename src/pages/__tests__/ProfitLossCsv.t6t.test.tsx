// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
const h = vi.hoisted(() => { const d = new Date(); return { local: `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    loads: [], drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [], trucks: [],
    expenses: [{ id:'e1', type:'insurance', amount:842.1, date:h.local, status:'approved', paidBy:'company' }],
  }),
}));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co', factoringFeePercent:2.5, iftaRates:{} } }) }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { ProfitLossReport } from '../ReportsCombined';
describe('T6t P&L spreadsheet keeps a loss as a number', () => {
  it('Profit / (Loss) -842.1 is a number cell, not guarded text', async () => {
    const blobs: Blob[] = [];
    (URL as any).createObjectURL = vi.fn((b: Blob) => { blobs.push(b); return 'blob:x'; });
    (URL as any).revokeObjectURL = vi.fn();
    render(<ProfitLossReport onCancel={() => {}} />);
    fireEvent.click(screen.getByText('Generate Report'));
    fireEvent.click(await screen.findByText('Export Spreadsheet'));
    await waitFor(() => expect(blobs.length).toBe(1));
    const csv: string = await new Promise(res => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.readAsText(blobs[0]); });
    const line = csv.split('\n').find(l => l.includes('Profit / (Loss)'))!;
    expect(line.endsWith(',-842.1')).toBe(true);
    expect(csv).not.toContain("'-");
  });
});
