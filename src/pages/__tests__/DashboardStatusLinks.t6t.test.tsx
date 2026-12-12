// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
const L = (id: string, status: string) => ({ id, loadNumber: id, status, rate: 1000, grandTotal: 1000, miles: 100, pickupDate: '2026-12-01', deliveryDate: '2026-12-02', customerName: 'Acme', driverName: 'Wendy', originCity: 'A', destCity: 'B' });
const tms = vi.hoisted(() => ({} as any));
Object.assign(tms, {
  loads: [L('AV-1', 'available'), L('DL-1', 'delivered'), L('PD-1', 'paid'), L('IN-1', 'invoiced')],
  kpis: { activeLoads: 1, activeDrivers: 1, loadsChange: 0, driversChange: 0, revenue: 0, netProfit: 0 },
  addLoad: vi.fn(), drivers: [], employees: [], invoices: [], settlements: [], expenses: [], factoringCompanies: [], trucks: [], trailers: [], trips: [], tasks: [],
  updateLoad: vi.fn(), linkLoadToTrip: vi.fn(), deleteLoad: vi.fn(),
});
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin' } }), useOptionalRole: () => 'admin' }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' }, theme: { primary: '#000' } }), useOptionalCompany: () => ({ companyProfile: { name: 'Test' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId: 't1' }) }));
vi.mock('recharts', () => { const Box = ({ children }: any) => <div>{children}</div>; return { ResponsiveContainer: Box, AreaChart: Box, Area: () => null, XAxis: () => null, YAxis: () => null, CartesianGrid: () => null, Tooltip: () => null, PieChart: Box, Pie: () => null, Cell: () => null }; });
vi.mock('../../components/StatsCard', () => ({ default: () => null }));
vi.mock('../../components/AddLoadModal', () => ({ default: () => null }));
vi.mock('../../components/CompactAlertsWidget', () => ({ default: () => null }));
vi.mock('../../components/CompactTasksWidget', () => ({ default: () => null }));
import Dashboard from '../Dashboard';
import Loads from '../Loads';

describe('T6t Dashboard status lines: clear label, and each opens its loads', () => {
  it('Paid and Invoiced are shown as "Invoiced / Paid / Completed"; clicking it opens Loads with only those', () => {
    window.sessionStorage.clear(); window.localStorage.clear();
    const onNavigate = vi.fn();
    render(<Dashboard onNavigate={onNavigate} />);
    expect(screen.queryByText('Completed')).toBeNull();
    const line = screen.getByRole('button', { name: /Invoiced \/ Paid \/ Completed/ });
    expect(line.textContent).toContain('2');
    fireEvent.click(line);
    expect(onNavigate).toHaveBeenCalledWith('Loads');
    cleanup();
    render(<Loads />);
    expect(screen.getByRole('status').textContent).toMatch(/Showing only Invoiced \/ Paid \/ Completed loads.*2/);
    expect(screen.queryAllByText('PD-1').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('IN-1').length).toBeGreaterThan(0);
    expect(screen.queryAllByText('AV-1')).toHaveLength(0);
    fireEvent.click(screen.getByRole('button', { name: 'Show all statuses' }));
    expect(screen.queryAllByText('AV-1').length).toBeGreaterThan(0);
  });
});
