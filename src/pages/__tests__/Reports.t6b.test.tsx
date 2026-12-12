// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => { const d=new Date(); return { date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [
    { id:'l1', loadNumber:'L1', status:'delivered', rate:1000, grandTotal:1000, lumperFee:200, lumperAmount:200, lumperPaidBy:'driver', deliveryDate:h.date, pickupDate:h.date, truckId:'t1', driverId:'d1' },
    { id:'l2', loadNumber:'L2', status:'delivered', rate:1000, grandTotal:1000, deliveryDate:h.date, pickupDate:h.date, truckId:'t1', driverId:'d1', isFactored:true, invoiceId:'i1' },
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
describe('T6b Reports page total', () => {
  it('total expenses includes factoring once and identity holds', async () => {
    render(<Reports />);
    await screen.findByText('Total Expenses');
    expect(screen.getAllByText('$2,000.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$1,275.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$600.00').length).toBeGreaterThan(0);
    expect(screen.getAllByText('$125.00').length).toBeGreaterThan(0);
    expect(screen.queryByText('$1,350.00')).toBeNull();
  });
});
