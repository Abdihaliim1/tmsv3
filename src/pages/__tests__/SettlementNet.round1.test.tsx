// @vitest-environment jsdom
import React from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { computeSettlementPay, validateSettlementPay } from '../../services/settlementMath';
import { getOpenCarry } from '../../services/settlementCarry';
import { buildAddLoadsPlan } from '../../services/settlementRulesT2';
import { LoadStatus, type Driver, type Load, type Settlement } from '../../types';
import Settlements from '../Settlements';

const company = {
  id: 'd', firstName: 'Pat', lastName: 'Mile', employeeType: 'driver', type: 'Company',
  status: 'active', taxType: 'w2', payment: { type: 'per_mile', perMileRate: 0.70 },
} as Driver;
const delivered = {
  id: 'l', loadNumber: 'L1', driverId: company.id, status: LoadStatus.Delivered,
  deliveryDate: '2026-10-05', pickupDate: '2026-10-05', rate: 2000, miles: 500,
} as Load;
let driver: Driver;
let selected: Load;
const addSettlement = vi.fn(async (_saved: Omit<Settlement, 'id'>) => 's');
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [selected], settlements: [], drivers: [driver], employees: [driver], expenses: [], addSettlement,
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: { name: 'Test' } }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role: 'admin' } }) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ isPlatformAdmin: false }) }));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  addSettlement.mockClear();
});

function openForm(payee = company, load = delivered) {
  driver = payee;
  selected = load;
  render(<Settlements />);
  fireEvent.click(screen.getByRole('button', { name: /Generate Settlement/ }));
  const dialog = within(screen.getByRole('dialog'));
  fireEvent.click(dialog.getByText('Custom date range'));
  screen.getByRole('dialog').querySelectorAll('input[type="date"]')
    .forEach(el => fireEvent.change(el, { target: { value: '2026-10-05' } }));
  const select = dialog.getAllByRole('combobox').find(el => el.querySelector('option[value="d"]'))!;
  fireEvent.change(select, { target: { value: 'd' } });
  fireEvent.click(dialog.getByTitle('Select this load for settlement'));
  return {
    dialog,
    set: (label: string, value: number) => fireEvent.change(dialog.getByLabelText(label), { target: { value } }),
    generate: () => act(async () => { fireEvent.click(dialog.getByRole('button', { name: 'Generate Settlement' })); }),
  };
}

describe('14. Authorize the final net, including tax, in Generate Settlement', () => {
  it.each([0, 1])('blocks non-loan deductions exceeding after-tax pay, even with an advance of $%s', async advance => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const form = openForm();
    form.set('Others', 300);
    form.set('Advances', advance);
    await form.generate();
    expect(addSettlement).not.toHaveBeenCalled();
    expect(confirm).not.toHaveBeenCalled();
    expect(form.dialog.getByText(/taxes and deductions exceed.*\$10\.03/i)).toBeTruthy();
  });

  it('permits an advance only after confirmation and never puts it in the carry queue', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const form = openForm();
    form.set('Advances', 300);
    await form.generate();
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/\$300\.00 cash advance.*-\$10\.03.*automatically/i));
    expect(addSettlement).not.toHaveBeenCalled();
    await form.generate();
    const saved = addSettlement.mock.calls[0][0];
    expect(saved).toMatchObject({ grossPay: 350, taxes: { total: 60.03 }, deductions: { cashAdvance: 300 }, netPay: -10.03 });
    expect(getOpenCarry([{ ...saved, id: 's' }], company.id)).toEqual({ amount: 0, ids: [] });
  });

  it('allows exactly zero after rounding the W-2 tax once', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const form = openForm();
    form.set('Others', 289.97);
    await form.generate();
    expect(confirm).not.toHaveBeenCalled();
    expect(addSettlement.mock.calls[0][0].netPay).toBe(0);
  });

  it('offers an owner operator a confirmed carry when the company keeps the whole TONU fee', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true);
    const owner = { ...company, type: 'OwnerOperator', deductionPreferences: { insurance: true },
      payment: { type: 'percentage', percentage: 0.88, weeklyInsurance: 276.92, tonuToDriver: false } } as Driver;
    const form = openForm(owner, { ...delivered, status: LoadStatus.TONU, miles: 0, tonuFee: 250 });
    await form.generate();
    expect(confirm).toHaveBeenCalledWith(expect.stringMatching(/\$0\.00 paid and carry \$276\.92/));
    expect(addSettlement).not.toHaveBeenCalled();
    await form.generate();
    expect(addSettlement.mock.calls[0][0]).toMatchObject({ grossPay: 0, netPay: 0, carryForwardAmount: 276.92 });
  });
});

describe('14. Pending settlement and consistency checks', () => {
  const append = (other: number, cashAdvance: number) => buildAddLoadsPlan({
    driver: company,
    settlement: { id: 's', type: 'driver', status: 'pending', driverId: 'd', loadIds: ['a'],
      deductions: { other, cashAdvance } } as Settlement,
    allLoads: ['a', 'b'].map(id => ({ ...delivered, id, miles: 250 })),
    addedLoadIds: ['b'],
  });

  it('blocks a pending append still negative before the advance', () => {
    expect(append(300, 1)).toMatchObject({ ok: false, reason: expect.stringMatching(/taxes and deductions exceed/i) });
  });
  it('requests confirmation on a pending loan balance and clears the warning once repaid', () => {
    const plan = append(0, 300);
    expect(plan.confirmation).toContain('-$10.03');
    expect(plan.updatedSettlement).toMatchObject({ netPay: -10.03, carryForwardAmount: 0 });
    expect(append(0, 250).confirmation).toBeUndefined();
  });
  it('checks the combined owner-driver balance against the corrected linehaul, not stale mileage', () => {
    const linked = { ...delivered, id: 'a', settlementId: 's', driverTotalGross: 350 };
    const plan = buildAddLoadsPlan({
      driver: { ...company, payment: { ...company.payment, ownerDriver: true } },
      settlement: { id: 's', type: 'driver', status: 'pending', driverId: 'd', loadIds: ['a'],
        grossPay: 2000, netPay: 100, deductions: { other: 1900 } },
      allLoads: [linked, { ...delivered, id: 'b', rate: 100 }],
      addedLoadIds: ['b'],
    });
    expect(plan.updatedSettlement).toMatchObject({ netPay: 200, grossPay: 2100 });
    expect(linked.driverTotalGross).toBe(350);
    expect(linked.settlementId).toBe('s');
  });
  it('counts incoming carry when validating the full deduction breakdown', () => {
    const inputs = { carryForward: 26.92 };
    const totals = computeSettlementPay([{ basePay: 500 }], inputs);
    expect(validateSettlementPay(totals, inputs)).toEqual({ valid: true, errors: [] });
  });
});
