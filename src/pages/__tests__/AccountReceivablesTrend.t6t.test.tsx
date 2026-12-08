// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  const first = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-01`;
  const key = new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  return { first, key, charts: [] as any[] };
});
vi.mock('recharts', () => {
  const Box = ({ children }: any) => <div>{children}</div>;
  const Bar = (p: any) => { h.charts.push(p.data); return <div>{p.children}</div>; };
  return { ResponsiveContainer: Box, BarChart: Bar, Bar: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null, Legend: () => null, PieChart: Box, Pie: () => null, Cell: () => null };
});
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  invoices: [], loads: [{ id:'l1', loadNumber:'L1', isFactored:true, factoringCompanyId:'f1', factoredDate:h.first, rate:1000, grandTotal:1000, status:'invoiced' }],
  factoringCompanies: [{ id:'f1', name:'F', feePercentage:2.5 }], updateInvoice: vi.fn(), deleteInvoice: vi.fn(),
  addFactoringCompany: vi.fn(), updateFactoringCompany: vi.fn(), deleteFactoringCompany: vi.fn(), updateLoad: vi.fn(),
  recordInvoicePayment: vi.fn(), employees: [], drivers: [], customers: [], brokers: [],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { companyName:'Test Co' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid:'u1', role:'accountant' } }) }));
import AccountReceivables from '../AccountReceivables';
describe('T6t AR factoring trend month', () => {
  it('a load factored on the 1st counts in that month', () => {
    render(<AccountReceivables />);
    fireEvent.click(screen.getByText('Factored Loads'));
    const data = h.charts.filter(Boolean).pop() as Array<{ month: string; factored: number }>;
    const row = data.find(r => r.month === h.key)!;
    expect(row.factored).toBe(1000);
  });
});
