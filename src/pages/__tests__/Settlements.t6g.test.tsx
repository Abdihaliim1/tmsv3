// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
const markSettlementPaid = vi.fn();
const updateSettlement = vi.fn();
const d = new Date(); const day = (d.getDay()+6)%7;
const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate()-day);
const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate()+6);
const ymd = (x:Date) => `${x.getFullYear()}-${String(x.getMonth()+1).padStart(2,'0')}-${String(x.getDate()).padStart(2,'0')}`;
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  settlements: [{ id:'s1', settlementNumber:'ST-1', type:'driver', driverId:'d1', status:'processed', periodStart:ymd(monday), periodEnd:ymd(sunday), loadIds:['l1'], grossPay:500, netPay:464.25, taxes:{total:85.75}, totalDeductions:25, lumperReimbursement:75, deductions:{cashAdvance:25}, recoveredExpenses:[] }],
  drivers:[{ id:'d1', firstName:'Walter', lastName:'W', type:'Company', taxType:'w2', payment:{type:'flat_rate',flatRate:350}, status:'active', employeeType:'driver' }],
  loads:[{ id:'l1', loadNumber:'L1', status:'delivered', deliveryDate:ymd(monday), driverId:'d1', rate:500 }],
  expenses:[], employees:[],
  addSettlement:vi.fn(), deleteSettlement:vi.fn(), updateSettlement, markSettlementPaid, updateExpense:vi.fn(), addLoadsToSettlement:vi.fn(),
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ id:'a1', role:'admin', name:'Admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin:true, activeTenantId:'t1' }) }));
import Settlements from '../Settlements';
describe('T6g Settlements page', () => {
  it('shows saved net 464.25 not 475 and Mark Paid uses markSettlementPaid', () => {
    render(<Settlements />);
    expect(screen.getAllByText('$464.25').length).toBeGreaterThan(0);
    expect(screen.queryByText('$475.00')).toBeNull();
    fireEvent.click(screen.getAllByTitle('Mark Paid')[0]);
    expect(markSettlementPaid).toHaveBeenCalledWith('s1');
    expect(updateSettlement).not.toHaveBeenCalledWith('s1', expect.objectContaining({ status:'paid' }));
  });
});
