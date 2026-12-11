// @vitest-environment jsdom
import React from 'react';
import { afterEach, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import Settlements from '../Settlements';

const updateSettlement = vi.fn();
const markSettlementPaid = vi.fn();
const today = new Date();
const date = [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-');
const row = {
  id: 's', type: 'driver', driverId: 'd', status: 'pending', grossPay: 350, netPay: -10.03,
  periodStart: date, periodEnd: date, loadIds: ['l'], totalDeductions: 300, taxes: { total: 60.03 },
  deductions: { cashAdvance: 0, other: 300 }, manualEntries: { cashAdvance: 0, other: 300 },
};
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  settlements: [row], updateSettlement, markSettlementPaid, expenses: [], employees: [],
  drivers: [{ id: 'd', type: 'Company', employeeType: 'driver', firstName: 'Pat', lastName: 'A', taxType: 'w2' }],
  loads: [{ id: 'l', driverId: 'd', loadNumber: 'L1', status: 'delivered', deliveryDate: date, rate: 350 }],
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin: false }) }));
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.clearAllMocks();
});

it.each([
  ['pending', 'Mark Processed', 0, false],
  ['processed', 'Mark Paid', 0, false],
  ['pending', 'Mark Processed', 1, false],
  ['processed', 'Mark Paid', 300, true],
] as const)('checks a legacy %s settlement before %s with a $%s advance', (status, title, amount, allowed) => {
  row.status = status;
  row.deductions = row.manualEntries = { cashAdvance: amount, other: 300 - amount };
  const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
  render(<Settlements />);
  fireEvent.click(screen.getAllByTitle(title)[0]);
  expect(updateSettlement).not.toHaveBeenCalled();
  if (allowed) {
    expect(markSettlementPaid).toHaveBeenCalledWith('s');
    expect(alert).not.toHaveBeenCalled();
  } else {
    expect(markSettlementPaid).not.toHaveBeenCalled();
    expect(alert).toHaveBeenCalledWith(expect.stringMatching(/cash advance/i));
  }
});
