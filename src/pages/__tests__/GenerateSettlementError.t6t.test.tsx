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
  drivers: [{ id:'d1', firstName:'Pat', lastName:'Mile', type:'Company', payment:{ type:'per_mile', perMileRate:0.6 }, status:'active', employeeType:'driver' }],
  loads: [{ id:'l1', loadNumber:'L-1', status:'delivered', deliveryDate:h.ymd, pickupDate:h.ymd, driverId:'d1', rate:1000, miles:500 }],
  expenses: [], employees: [{ id:'d1', firstName:'Pat', lastName:'Mile', type:'Company', payment:{ type:'per_mile', perMileRate:0.6 }, status:'active', employeeType:'driver' }], trucks: [],
  addSettlement: h.addSettlement, deleteSettlement: vi.fn(), updateSettlement: vi.fn(), markSettlementPaid: vi.fn(), updateExpense: vi.fn(), addLoadsToSettlement: vi.fn(),
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ id:'a1', role:'admin', name:'Admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin:true, activeTenantId:'t1' }) }));
import Settlements from '../Settlements';
describe('T6t Generate Settlement problems show in the dialog', () => {
  it('a company driver with no tax type: message inside the dialog, no pop-up, nothing saved', async () => {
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
    fireEvent.click(screen.getByText('L-1').closest('tr')!.querySelector('input[type="checkbox"]')!);
    const buttons = screen.getAllByText('Generate Settlement');
    fireEvent.click(buttons[buttons.length - 1]);
    const box = await screen.findByRole("alert");
    expect(box.textContent).toContain('Set the tax type (W-2 or 1099) in the driver profile.');
    expect(screen.getByRole('dialog').contains(box)).toBe(true);
    expect(alert).not.toHaveBeenCalled();
    expect(h.addSettlement).not.toHaveBeenCalled();
  });
});

