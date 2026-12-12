// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ViewLoadModal } from '../Loads';
import { calculatePeriodDriverPay } from '../../services/businessLogic';

describe('T6t code-type fixes with visible effects', () => {
  it('an invoiced load gets a colored status label', () => {
    render(<ViewLoadModal isOpen onClose={() => {}} load={{ id: 'l1', loadNumber: 'L1', status: 'invoiced', rate: 1000, grandTotal: 1000, miles: 100, originCity: 'A', originState: 'TX', destCity: 'B', destState: 'OK', pickupDate: '2026-03-01', deliveryDate: '2026-03-02' } as never} onEdit={() => {}} />);
    const label = screen.getAllByText(/invoiced/i).find(e => /bg-/.test(e.className));
    expect(label?.className).toMatch(/bg-indigo-100/);
  });
  it('the old period driver pay helper now counts invoiced loads like the P&L', () => {
    const loads = [{ id: 'a', status: 'invoiced', rate: 1000, miles: 500, deliveryDate: '2026-03-10', pickupDate: '2026-03-09', driverId: 'C1' }] as never[];
    const drivers = [{ id: 'C1', type: 'Company', payment: { type: 'per_mile', perMileRate: 0.6 } }] as never[];
    expect(calculatePeriodDriverPay(loads, [], new Date(2026, 2, 1), new Date(2026, 2, 31, 23, 59, 59), drivers)).toBe(300);
  });
});
