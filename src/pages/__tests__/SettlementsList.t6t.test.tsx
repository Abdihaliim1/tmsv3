// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const h = vi.hoisted(() => {
  const d = new Date();
  const ymd = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
  return { ymd, addSettlement: vi.fn(async () => ({ id: 's1' })), settlements: [{ id:'s1', settlementNumber:'ST-2026-1001', type:'driver', driverId:'d1', status:'pending', loadIds:[], loads:[], grossPay:1000, totalDeductions:100, deductions:{ fuel:100 }, taxes:{ federal:75, state:20, socialSecurity:62, medicare:14.5, total:171.5 }, lumperReimbursement:50, netPay:778.5, periodStart:ymd, periodEnd:ymd, createdAt:ymd }] };
});
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  settlements: h.settlements,
  drivers: [{ id:'d1', firstName:'Pat', lastName:'Mile', type:'Company', taxType:'1099', payment:{ type:'per_mile', perMileRate:0.6 }, status:'active', employeeType:'driver' }],
  loads: [{ id:'l1', loadNumber:'TONU-1', status:'tonu', deliveryDate:h.ymd, pickupDate:h.ymd, driverId:'d1', rate:300, tonuFee:300, miles:0 }],
  expenses: [], employees: [], trucks: [],
  addSettlement: h.addSettlement, deleteSettlement: vi.fn(), updateSettlement: vi.fn(), markSettlementPaid: vi.fn(), updateExpense: vi.fn(), addLoadsToSettlement: vi.fn(),
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ id:'a1', role:'admin', name:'Admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin:true, activeTenantId:'t1' }) }));
import Settlements from '../Settlements';
describe('T6t settlement list row adds up', () => {
  it('shows tax withheld and lumper so gross - deductions - tax + lumper = net', () => {
    render(<Settlements />);
    const row = screen.getByText('ST-2026-1001').closest('tr')!;
    const t = row.textContent || '';
    expect(t).toContain('-$100.00');
    expect(t).toContain('Tax withheld -$171.50');
    expect(t).toContain('Lumper added +$50.00');
    expect(t).toContain('$778.50');
  });
});
