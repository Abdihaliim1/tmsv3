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
    { id:'t3', number:'103', ownership:'leased', monthlyPayment:2400 },
  ],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test', factoringFeePercent:2.5 } }) }));
vi.mock('recharts', () => {
  const Box = ({children}:any)=><div>{children}</div>;
  return { ResponsiveContainer:Box, AreaChart:Box, Area:()=>null, BarChart:Box, Bar:()=>null,
    XAxis:()=>null, YAxis:()=>null, CartesianGrid:()=>null, Tooltip:()=>null, PieChart:Box, Pie:()=>null, Cell:()=>null, Legend:()=>null };
});
vi.mock('../../components/IFTAReportPanel', () => ({ default: ({quarter,year}:any)=><div>IFTA {quarter} {year} <button>Export CSV</button><button>Print</button></div> }));
import { UnitOperatingIncomeReport } from '../ReportsCombined';
describe('T6t year fix B and D on the Unit Operating report', () => {
  it('shows the trucks with a payment but no start date, and Export CSV has the O/O Insurance Recovered column', () => {
    const created: string[] = [];
    const orig = URL.createObjectURL;
    (URL as any).createObjectURL = (b: Blob) => { const r = new FileReader(); r.onload = () => created.push(String(r.result)); r.readAsText(b); return 'blob:x'; };
    render(<UnitOperatingIncomeReport onBack={() => {}} />);
    expect(screen.getByRole('note').textContent).toBe('No payment start date: 103. These are counted from the date the truck was added.');
    fireEvent.click(screen.getByRole('button', { name: 'Export CSV' }));
    return new Promise<void>(res => setTimeout(() => {
      expect(created[0].split('\n')[0]).toContain('O/O Insurance Recovered');
      // Negative amounts are numbers, never text with an apostrophe (tester: '-1850.00).
      expect(created[0]).not.toContain("'-");
      expect(created[0]).toMatch(/,-\d/);
      (URL as any).createObjectURL = orig;
      res();
    }, 200));
  });
});
