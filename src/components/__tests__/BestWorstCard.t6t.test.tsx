// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, within } from '@testing-library/react';
const day = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-05`; })();
const mk = (id: string, o: string, dst: string, rate: number, miles: number, broker: string) =>
  ({ id, loadNumber: id, status: 'delivered', rate, grandTotal: rate, miles, originState: o, destState: dst, customerName: broker, brokerName: broker, driverId: 'c1', driverName: 'Chris One', pickupDate: day, deliveryDate: day });
const tms = vi.hoisted(() => ({ loads: [] as any[], drivers: [{ id: 'c1', firstName: 'Chris', lastName: 'One', type: 'Company', payment: { type: 'per_mile', perMileRate: 0.5 } }], invoices: [], factoringCompanies: [], expenses: [] }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => tms }));
import BestWorstCard from '../BestWorstCard';

describe('T6t Dashboard best and worst by profit per mile', () => {
  it('ranks lanes; switching to Brokers regroups', () => {
    // profit per mile = rate/miles - 0.5 pay
    tms.loads = [
      mk('a', 'TX', 'OK', 3000, 1000, 'B1'), // 2.50
      mk('b', 'TX', 'KS', 1000, 1000, 'B2'), // 0.50
      ...['IL', 'IN', 'OH', 'MO', 'NM'].map((st, i) => mk(`x${i}`, 'MO', st, 1500, 1000, 'B3')), // 1.00
    ];
    render(<BestWorstCard />);
    const best = screen.getByText('Best 5').parentElement!;
    const worst = screen.getByText('Worst 5').parentElement!;
    expect(within(best).getAllByRole('row')[1].textContent).toContain('TX to OK');
    expect(within(best).getAllByRole('row')[1].textContent).toContain('$2.50');
    expect(within(worst).getAllByRole('row')[1].textContent).toContain('TX to KS');
    fireEvent.click(screen.getByRole('tab', { name: 'Brokers' }));
    expect(within(screen.getByText('Best 5').parentElement!).getAllByRole('row')[1].textContent).toContain('B1');
  });
});
