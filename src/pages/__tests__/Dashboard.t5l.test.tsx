// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
const h = vi.hoisted(() => { const d=new Date(); return { role:'admin', date:`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}` }; });
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'u1', role:h.role } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' }, theme:{ primary:'#000' } }) }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [{ id:'l1', loadNumber:'L100', status:'delivered', rate:4000, grandTotal:4000, driverTotalGross:1200, customerName:'Acme', driverName:'Wendy', originCity:'A', destCity:'B', deliveryDate:h.date, pickupDate:h.date }],
  kpis:{ activeLoads:1, activeDrivers:1, loadsChange:0, driversChange:0, revenue:4000, netProfit:0 },
  addLoad:vi.fn(), drivers:[], employees:[], invoices:[], settlements:[], expenses:[], factoringCompanies:[], trucks:[], tasks:[],
}) }));
vi.mock('recharts', () => { const Box=({children}:any)=><div>{children}</div>; return { ResponsiveContainer:Box, AreaChart:Box, Area:()=>null, XAxis:()=>null, YAxis:()=>null, CartesianGrid:()=>null, Tooltip:()=>null, PieChart:Box, Pie:()=>null, Cell:()=>null }; });
vi.mock('../../components/StatsCard', () => ({ default:()=>null }));
vi.mock('../../components/AddLoadModal', () => ({ default:()=>null }));
vi.mock('../../components/CompactAlertsWidget', () => ({ default:()=>null }));
vi.mock('../../components/CompactTasksWidget', () => ({ default:()=>null }));
import Dashboard from '../Dashboard';
describe('T5l Dashboard rate table', () => {
  it('admin sees revenue not driver pay; driver sees neither', () => {
    h.role='admin';
    const { unmount } = render(<Dashboard />);
    expect(screen.getAllByText('$4,000').length).toBeGreaterThan(0);
    expect(screen.queryByText('$1,200')).toBeNull();
    unmount();
    h.role='driver';
    render(<Dashboard />);
    expect(screen.queryByText('$4,000')).toBeNull();
    expect(screen.queryByText('$1,200')).toBeNull();
  });
});
