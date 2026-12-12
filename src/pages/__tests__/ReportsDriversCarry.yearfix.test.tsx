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
  settlements:[{ id:'s1', settlementNumber:'ST-1', type:'driver', driverId:'d1', status:'paid', periodStart:h.date, periodEnd:h.date, loadIds:['l2'], grossPay:250, totalDeductions:276.92, netPay:0, carryForwardAmount:26.92, deductions:{ insurance:276.92 } }], expenses:[], factoringCompanies:[],
  trucks:[{ id:'t1', number:'101', ownership:'leased', monthlyPayment:1000, leaseStartDate:h.date }],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test', factoringFeePercent:2.5 } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ role:'admin' } }) }));
vi.mock('recharts', () => { const Box=({children}:any)=><div>{children}</div>; return { ResponsiveContainer:Box, AreaChart:Box, Area:()=>null, BarChart:Box, Bar:()=>null, XAxis:()=>null, YAxis:()=>null, CartesianGrid:()=>null, Tooltip:()=>null, PieChart:Box, Pie:()=>null, Cell:()=>null, Legend:()=>null, LineChart:Box, Line:()=>null }; });
import Reports from '../Reports';
describe('T6t year fix E: Drivers report shows the carried balance and never counts it as paid', () => {
  it('a $0 carried settlement: Net paid so far $0.00 (not -$26.92), Carried to next -$26.92', async () => {
    render(<Reports />);
    fireEvent.click(await screen.findByRole('button', { name: 'Drivers' }));
    expect(screen.getByText('Carried to next')).toBeTruthy();
    const cells = Array.from(screen.getByText('D One').closest('tr')!.querySelectorAll('td')).map(td => td.textContent);
    expect(cells[cells.length - 2]).toBe('$0.00');
    expect(cells[cells.length - 1]).toBe('-$26.92');
  });
});
