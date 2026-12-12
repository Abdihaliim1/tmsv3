// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
const tms = vi.hoisted(() => ({
  settlements: [], drivers: [], loads: [], expenses: [], employees: [], trucks: [],
  addSettlement: vi.fn(), deleteSettlement: vi.fn(), updateSettlement: vi.fn(), markSettlementPaid: vi.fn(), updateExpense: vi.fn(), addLoadsToSettlement: vi.fn(),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { id: 'a1', role: 'admin', name: 'Admin' } }), useOptionalRole: () => 'admin' }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin: true, activeTenantId: 't1' }) }));
import Settlements from '../Settlements';

const statusSelect = () => screen.getAllByRole('combobox').find(s => (s as HTMLSelectElement).querySelector('option[value="paid"]') && (s as HTMLSelectElement).textContent?.includes('All Statuses')) as HTMLSelectElement;

describe('T6t page filters are remembered when you come back', () => {
  it('Settlements status filter stays after leaving and reopening the page', () => {
    window.sessionStorage.clear();
    render(<Settlements />);
    fireEvent.change(statusSelect(), { target: { value: 'paid' } });
    cleanup(); // leave the page
    render(<Settlements />);
    expect(statusSelect().value).toBe('paid');
    window.sessionStorage.clear();
  });
});
