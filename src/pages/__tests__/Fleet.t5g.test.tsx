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
    trailers: [], loads: [], expenses: [{ id:'e1', truckId:'t1', type:'insurance', amount:500, date:h.today, status:'approved', paidBy:'company' }],
    drivers: [], employees: [], settlements: [], invoices: [], factoringCompanies: [],
    addTruck: vi.fn(), updateTruck: vi.fn(), deleteTruck: vi.fn(), addTrailer: vi.fn(), updateTrailer: vi.fn(), deleteTrailer: vi.fn(),
  }),
}));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user: { role:'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ theme:{primary:'#000',accent:'#000'} }) }));

import Fleet from '../Fleet';

describe('T5g Fleet page path', () => {
  it('renders profit with lease + insurance once', async () => {
    render(<Fleet />);
    fireEvent.click(screen.getByText('Calculate Profit'));
    const cells = await screen.findAllByText('$-1,500.00');
    expect(cells.length).toBeGreaterThan(0);
    expect(screen.queryByText('$-2,000.00')).toBeNull();
  });
});
