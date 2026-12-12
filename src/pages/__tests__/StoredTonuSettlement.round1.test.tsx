// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import { computeStoredDriverPayFields } from '../../services/businessLogic';
import { perMileZeroMileLoads } from '../../services/settlementRulesT2';
import { LoadStatus, type Driver, type Load } from '../../types';
import Settlements from '../Settlements';

const driver = {
  id: 'd', firstName: 'Pat', lastName: 'Mile', employeeType: 'driver', type: 'Company',
  status: 'active', taxType: '1099', payment: { type: 'per_mile', perMileRate: 0.65 },
} as Driver;
const dispatched = {
  id: 'l', loadNumber: 'TONU-1', driverId: driver.id, status: LoadStatus.Dispatched,
  deliveryDate: '2026-10-05', pickupDate: '2026-10-05', rate: 2000, miles: 0, tonuFee: 250,
} as Load;
const tonu = { ...dispatched, status: LoadStatus.TONU };
const stored = { ...tonu, ...computeStoredDriverPayFields(tonu, driver) };
const addSettlement = vi.fn(async () => 's');
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [stored], settlements: [], drivers: [driver], employees: [driver], expenses: [], addSettlement,
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin: false }) }));
afterEach(cleanup);

it('Generate Settlement saves the stored TONU fee once even with zero miles', async () => {
  render(<Settlements />);
  fireEvent.click(screen.getByRole('button', { name: /Generate Settlement/ }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByText('Custom date range'));
  screen.getByRole('dialog').querySelectorAll('input[type="date"]')
    .forEach(el => fireEvent.change(el, { target: { value: '2026-10-05' } }));
  const payee = dialog.getAllByRole('combobox').find(el => el.querySelector('option[value="d"]'))!;
  fireEvent.change(payee, { target: { value: 'd' } });
  fireEvent.click(dialog.getByTitle('Select this load for settlement'));
  await act(async () => { fireEvent.click(dialog.getByRole('button', { name: 'Generate Settlement' })); });
  expect(addSettlement).toHaveBeenCalledWith(
    expect.objectContaining({ grossPay: 250, netPay: 250, loadIds: ['l'] }), expect.anything(),
  );
});

it('exempts a billed TONU by history but still blocks ordinary zero-mile loads', () => {
  const paid = { ...stored, status: LoadStatus.Paid, statusHistory: [{ status: LoadStatus.TONU }] } as Load;
  const ordinary = { ...dispatched, status: LoadStatus.Delivered };
  expect(perMileZeroMileLoads([stored, paid, ordinary])).toEqual([ordinary]);
});
