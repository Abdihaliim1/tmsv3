// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => { const d=new Date(); return { withLoad:false, date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: h.withLoad ? [{ id:'l1', loadNumber:'L1', status:'delivered', rate:4000, grandTotal:4000, deliveryDate:h.date, pickupDate:h.date, driverId:'d1', driverTotalGross:1200 }] : [],
  drivers: h.withLoad ? [{ id:'d1', type:'Company', payment:{ type:'percentage', percentage:30 } }] : [],
  employees: [], settlements: [], invoices: [], factoringCompanies: [],
  expenses: [{ id:'e1', type:'insurance', amount:450, date:h.date, status:'approved', paidBy:'company' }],
  trucks: [
    { id:'t1', number:'101', monthlyPayment:1200, leaseStartDate:h.date },
    { id:'t2', number:'102', monthlyPayment:900, loanStartDate:h.date },
  ],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test', factoringFeePercent:2.5 } }) }));
vi.mock('recharts', () => {
  const Box = ({children}:any)=><div>{children}</div>;
  return { ResponsiveContainer:Box, AreaChart:Box, Area:()=>null, BarChart:Box, Bar:()=>null,
    XAxis:()=>null, YAxis:()=>null, CartesianGrid:()=>null, Tooltip:()=>null, PieChart:Box, Pie:()=>null, Cell:()=>null, Legend:()=>null };
});
vi.mock('../../components/IFTAReportPanel', () => ({ default: ({quarter,year}:any)=><div>IFTA {quarter} {year} <button>Export CSV</button><button>Print</button></div> }));
import { CompanyOverviewReport, TaxReport, UnitOperatingIncomeReport, StateMilesReport } from '../ReportsCombined';
describe('T5k report totals', () => {
  it('Company Overview totals 2550 and net -2550', async () => {
    render(<CompanyOverviewReport onCancel={()=>{}} />);
    const now = new Date(); const m = String(now.getMonth()+1); const y = String(now.getFullYear());
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target:{ value:m } });
    fireEvent.change(selects[1], { target:{ value:y } });
    fireEvent.change(selects[2], { target:{ value:m } });
    fireEvent.change(selects[3], { target:{ value:y } });
    fireEvent.click(screen.getByText('Generate Report'));
    expect((await screen.findAllByText('$2,550.00')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('$-2,550.00')).length).toBeGreaterThan(0);
  });
  it('Tax Report shows 2550 expenses and -2550 net', () => {
    render(<TaxReport onBack={()=>{}} />);
    expect(screen.getAllByText('$2,550.00').length).toBeGreaterThan(0);
    expect(screen.getByText(/Net profit for period: \$-2,550\.00/)).toBeTruthy();
  });
  it('Unit Operating Income includes 101 lease and 102 loan', () => {
    render(<UnitOperatingIncomeReport onBack={()=>{}} />);
    expect(screen.getByText('$1,200.00')).toBeTruthy();
    expect(screen.getByText('$900.00')).toBeTruthy();
  });
  it('passes picked quarter into IFTA panel', () => {
    render(<StateMilesReport onBack={()=>{}} scope="quarter" includeIFTA />);
    const picker = screen.getAllByRole('combobox')[0];
    fireEvent.change(picker, { target:{ value:'1' } });
    expect(screen.getByText(/IFTA Q1/)).toBeTruthy();
  });
  it('with a load, total expenses exclude driver pay and rows add to net', async () => {
    h.withLoad = true;
    render(<CompanyOverviewReport onCancel={()=>{}} />);
    const now = new Date(); const m = String(now.getMonth()+1); const y = String(now.getFullYear());
    const selects = screen.getAllByRole('combobox');
    fireEvent.change(selects[0], { target:{ value:m } });
    fireEvent.change(selects[1], { target:{ value:y } });
    fireEvent.change(selects[2], { target:{ value:m } });
    fireEvent.change(selects[3], { target:{ value:y } });
    fireEvent.click(screen.getByText('Generate Report'));
    const totals = await screen.findAllByText('$2,650.00');
    expect(totals.length).toBeGreaterThan(0);
    expect((await screen.findAllByText('$1,200.00')).length).toBeGreaterThan(0);
    expect((await screen.findAllByText('$150.00')).length).toBeGreaterThan(0);
    h.withLoad = false;
  });
});
