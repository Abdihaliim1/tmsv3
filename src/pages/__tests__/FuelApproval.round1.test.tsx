// @vitest-environment jsdom
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { formatLocalDate } from '../../utils/dateOnly';
import { estimateFleetMpg, estimateFuelCost } from '../../services/loadProfit';
import type { Expense, Load } from '../../types';
import ReportsCombined from '../ReportsCombined';

vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  loads: [load], trucks: [{ id: 't', number: 'Truck 1' }], expenses,
}) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile: {} }) }));

const date = formatLocalDate(new Date());
const load = { id: 'one', status: 'delivered', truckId: 't', miles: 600, deliveryDate: date } as Load;
const approved: Expense = {
  id: 'ok', type: 'fuel', submittedByDriver: true, status: 'approved', truckId: 't',
  date, gallons: 100, amount: 350, description: 'Fuel',
};
const expenses: Expense[] = [
  approved,
  { ...approved, id: 'pending', status: 'pending', amount: 450 },
  { ...approved, id: 'rejected', status: 'rejected', amount: 500, submittedByDriver: false },
];

describe('Fuel approval in mileage reports and profit estimates', () => {
  it('uses the same eligible gallons and costs for MPG and price per gallon', () => {
    expect(estimateFleetMpg([load], expenses, () => true)).toBe(6);
    expect(estimateFleetMpg([load], [{ ...approved, submittedByDriver: false, status: 'pending' }], () => true)).toBe(6);
  });

  it('removes unapproved reports from the monthly diesel price', () => {
    expect(estimateFuelCost(load, { fleetMpg: 6, fuelExpenses: expenses })?.cost).toBe(350);
    expect(estimateFuelCost(load, { fleetMpg: 6, fuelExpenses: expenses.slice(1) })).toBeNull();
  });

  it('leaves pending driver reports and rejected purchases out of the MPG report', () => {
    window.history.replaceState({ page: 'ReportsCombined' }, '');
    render(<ReportsCombined />);
    fireEvent.click(screen.getByText('Miles per Gallon'));
    const row = screen.getByText('Truck 1').closest('tr')!;
    expect(within(row).getAllByRole('cell').map(c => c.textContent))
      .toEqual(['Truck 1', '600', '$350.00', '100.0', '6.0']);
  });
});
