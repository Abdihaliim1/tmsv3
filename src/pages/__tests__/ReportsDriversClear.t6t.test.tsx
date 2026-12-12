// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const h = vi.hoisted(() => { const d=new Date(); return { date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [
    { id:'l1', loadNumber:'L1', driverName:'D One', status:'delivered', rate:1000, grandTotal:1000, lumperFee:200, lumperAmount:200, lumperPaidBy:'driver', deliveryDate:h.date, pickupDate:h.date, truckId:'t1', driverId:'d1' },
    { id:'l2', loadNumber:'L2', driverName:'D One', status:'delivered', rate:1000, grandTotal:1000, deliveryDate:h.date, pickupDate:h.date, truckId:'t1', driverId:'d1', isFactored:true, invoiceId:'i1', settlementId:'s1' },
  ],
  drivers:[{ id:'d1', firstName:'D', lastName:'One', type:'Company', payment:{type:'percentage',percentage:30} }],
  employees:[{ id:'e1', firstName:'P', lastName:'Dis', employeeType:'dispatcher', status:'active', defaultCommissionType:'percentage', defaultCommissionRate:3 }],
  invoices:[{ id:'i1', loadIds:['l2'], amount:1000, isFactored:true, factoringFee:50, factoringFeePercent:2.5, status:'pending' }],
  settlements:[], expenses:[], factoringCompanies:[],
  trucks:[{ id:'t1', number:'101', ownership:'leased', monthlyPayment:1000, leaseStartDate:h.date }],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test', factoringFeePercent:2.5 } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ role:'admin' } }) }));
vi.mock('recharts', () => { const Box=({children}:any)=><div>{children}</div>; return { ResponsiveContainer:Box, AreaChart:Box, Area:()=>null, BarChart:Box, Bar:()=>null, XAxis:()=>null, YAxis:()=>null, CartesianGrid:()=>null, Tooltip:()=>null, PieChart:Box, Pie:()=>null, Cell:()=>null, Legend:()=>null, LineChart:Box, Line:()=>null }; });
import Reports from '../Reports';
describe('T6t Drivers report: what was earned and what was settled is clear (owner: 85k miles, paid 12k)', () => {
  it('columns say Earned, Loads settled 1 of 2, Settled so far, Not settled yet, Net paid so far; a note says pay is waiting; $0.00 deductions not -$0.00', async () => {
    render(<Reports />);
    fireEvent.click(await screen.findByRole('button', { name: 'Drivers' }));
    for (const h2 of ['Earned', 'Pay % of revenue', 'Loads settled', 'Settled so far', 'Not settled yet', 'Net paid so far']) expect(screen.getByText(h2)).toBeTruthy();
    expect(screen.queryByText('Unsettled')).toBeNull();
    const row = screen.getByText('D One').closest('tr')!;
    const cells = Array.from(row.querySelectorAll('td')).map(td => td.textContent);
    expect(cells).toContain('1 of 2');
    expect(cells).toContain('30.0%');
    expect(cells).not.toContain('-$0.00');
    expect(screen.getByRole('status').textContent).toMatch(/\$300\.00 of driver pay \(1 loads\) has not been put on a settlement yet/);
  });
});
