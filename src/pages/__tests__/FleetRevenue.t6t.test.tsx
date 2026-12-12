// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';

const h = vi.hoisted(() => {
  const today = new Date();
  const local = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  return { today: local };
});
vi.mock('../../context/TMSContext', () => ({
  useTMS: () => ({
    trucks: [{ id:'t1', number:'101', truckNumber:'101', status:'available', ownership:'owned', monthlyPayment:1000, leaseStartDate:h.today, monthlyInsuranceCost:500, insurancePaidBy:'company' }],
    trailers: [], loads: [
      { id:'L1', status:'delivered', rate:2000, miles:800, deliveryDate:h.today, pickupDate:h.today, truckId:'t1' },
      { id:'L4', status:'tonu', rate:1800, tonuFee:250, miles:0, deliveryDate:h.today, pickupDate:h.today, truckId:'t1' },
      { id:'L5', status:'delivered', rate:2500, lumperAmount:200, lumperPaidBy:'broker', miles:900, deliveryDate:h.today, pickupDate:h.today, truckId:'t1' },
    ], expenses: [],
    drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [],
    addTruck: vi.fn(), updateTruck: vi.fn(), deleteTruck: vi.fn(), addTrailer: vi.fn(), updateTrailer: vi.fn(), deleteTrailer: vi.fn(),
  }),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role:'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ theme:{primary:'#000',accent:'#000'} }) }));

import Fleet from '../Fleet';

describe('T6t Fleet truck profit uses the P&L revenue', () => {
  it('truck 101 revenue: 2,000 + 250 TONU + 2,500 = 4,750 (broker lumper left out)', async () => {
    render(<Fleet />);
    fireEvent.click(screen.getByText('Calculate Profit'));
    expect((await screen.findAllByText('$4,750.00')).length).toBeGreaterThan(0);
  });
});
