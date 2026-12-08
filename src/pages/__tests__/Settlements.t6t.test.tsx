// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  return { ymd, addSettlement: vi.fn(async () => ({ id: 's1' })) };
});
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  settlements: [],
  drivers: [{ id:'d1', firstName:'Pat', lastName:'Mile', type:'Company', taxType:'1099', payment:{ type:'per_mile', perMileRate:0.6 }, status:'active', employeeType:'driver' }],
  loads: [{ id:'l1', loadNumber:'TONU-1', status:'tonu', deliveryDate:h.ymd, pickupDate:h.ymd, driverId:'d1', rate:300, tonuFee:300, miles:0 }],
  expenses: [], employees: [], trucks: [],
  addSettlement: h.addSettlement, deleteSettlement: vi.fn(), updateSettlement: vi.fn(), markSettlementPaid: vi.fn(), updateExpense: vi.fn(), addLoadsToSettlement: vi.fn(),
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ id:'a1', role:'admin', name:'Admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin:true, activeTenantId:'t1' }) }));
import Settlements from '../Settlements';
describe('T6t per-mile driver TONU settlement', () => {
  it('row shows TONU fee once and Generate is not blocked by 0 miles', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    vi.spyOn(window, 'confirm').mockImplementation(() => true);
    render(<Settlements />);
    fireEvent.click(screen.getAllByText('Generate Settlement')[0]);
    fireEvent.click(screen.getByText('Custom date range'));
    const dates = document.querySelectorAll('input[type="date"]');
    fireEvent.change(dates[0], { target: { value: h.ymd } });
    fireEvent.change(dates[1], { target: { value: h.ymd } });
    const sel = screen.getAllByRole('combobox').filter(s => (s as HTMLSelectElement).querySelector('option[value="d1"]')).pop()!;
    fireEvent.change(sel, { target: { value: 'd1' } });
    const row = screen.getByText('TONU-1').closest('tr')!;
    expect(row.textContent).toContain('$300.00');
    expect(row.textContent).not.toContain('$600.00');
    fireEvent.click(row.querySelector('input[type="checkbox"]')!);
    const buttons = screen.getAllByText('Generate Settlement');
    fireEvent.click(buttons[buttons.length - 1]);
    await new Promise(r => setTimeout(r, 50));
    const zeroMile = alert.mock.calls.find(c => String(c[0]).includes('0 miles'));
    expect(zeroMile).toBeUndefined();
  });
});
