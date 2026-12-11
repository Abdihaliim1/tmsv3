// @vitest-environment jsdom
import React from 'react';
import { expect, it, vi } from 'vitest';
import { fireEvent, render, screen, within } from '@testing-library/react';
import Reports from '../Reports';

vi.mock('../../context/CompanyContext', () => ({
  useCompany: () => ({ companyProfile: { factoringFeePercent: 2.5 } }),
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => data }));
vi.mock('recharts', () => ({
  ResponsiveContainer: () => null, AreaChart: () => null, Area: () => null,
  BarChart: () => null, Bar: () => null, XAxis: () => null, YAxis: () => null,
  CartesianGrid: () => null, Tooltip: () => null, PieChart: () => null,
  Pie: () => null, Cell: () => null, Legend: () => null,
}));

const date = '2026-01-01';
const rows = [
  { id: 'paid', status: 'paid', netPay: 80 },
];
const data = {
  loads: rows.map(({ id }) => ({
    id, driverId: id, driverName: 'Driver ' + id, status: 'delivered',
    driverTotalGross: 100, rate: 500, deliveryDate: date, settlementId: 's-' + id,
  })),
  drivers: rows.map(({ id }) => ({ id, type: 'OwnerOperator' })),
  settlements: rows.map(({ id, ...values }) => ({
    id: 's-' + id, type: 'driver', driverId: id, loadIds: [id],
    grossPay: 100, totalDeductions: 20, ...values,
  })),
  expenses: [], invoices: [], employees: [], trucks: [], factoringCompanies: [],
};

it('includes local first-day deliveries and their payments east of UTC', () => {
  // Simulate a local midnight whose UTC timestamp is still the preceding month.
  const midnight = new Date(2026, 0, 1);
  const original = Date.prototype.toISOString;
  const iso = vi.spyOn(Date.prototype, 'toISOString').mockImplementation(function (this: Date) {
    return this.getTime() === midnight.getTime() ? '2025-12-31T15:00:00.000Z' : original.call(this);
  });
  try {
    render(<Reports />);
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'custom_month' } });
    fireEvent.change(document.querySelector('input[type="month"]')!, { target: { value: '2026-01' } });
    fireEvent.click(screen.getByRole('button', { name: 'Drivers' }));
    const row = screen.getByText('Driver paid').closest('tr')!;
    expect(within(row).getByText('$80.00')).toBeTruthy();
  } finally {
    iso.mockRestore();
  }
});
