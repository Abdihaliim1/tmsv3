// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { ViewLoadModal } from '../Loads';
import { LoadStatus } from '../../types';
const load = { id:'l1', loadNumber:'L1', status:LoadStatus.Delivered, rate:3200, grandTotal:3200.25, miles:100, driverTotalGross:800, originCity:'Austin', originState:'TX', destCity:'Dallas', destState:'TX', pickupDate:'2026-12-04', deliveryDate:'2026-12-05', totalAccessorials:0.25 } as never;
describe('T6r load view roles', () => {
  it('limited role hides company money and edit, shows pay', () => {
    render(<ViewLoadModal isOpen onClose={()=>{}} load={load} onEdit={()=>{}} limitedRole />);
    expect(screen.queryByText('Edit Load')).toBeNull();
    expect(screen.queryByText('Financial')).toBeNull();
    expect(screen.queryByText('$3,200.25')).toBeNull();
    expect(screen.getByText(/Your pay/)).toBeTruthy();
  });
  it('full role shows edit and financial', () => {
    render(<ViewLoadModal isOpen onClose={()=>{}} load={load} onEdit={()=>{}} />);
    expect(screen.getByText('Edit Load')).toBeTruthy();
    expect(screen.getByText('Financial')).toBeTruthy();
  });
});

it('shows the linked TONU bill, excluding the stale freight total', () => {
  const billed = { ...load as object, status: 'invoiced', statusHistory: [{ status: 'tonu' }],
    tonuFee: 250, detentionAmount: 50, layoverAmount: 40 };
  render(<ViewLoadModal isOpen onClose={() => {}} load={billed as never} />);
  expect(screen.getByText('$340.00')).toBeTruthy();
  expect(screen.queryByText('$3,200.25')).toBeNull();
  expect(screen.queryByText('Rate/Mile:')).toBeNull();
});

it('shows company owner pay for an unsettled load and preserves the settled figure', () => {
  const driver = { type: 'Company', id: 'd', payment: { type: 'per_mile', perMileRate: 0.65, ownerDriver: true } } as never;
  const props = { isOpen: true, onClose: () => {}, limitedRole: true, driver };
  const current = { ...load as object, driverId: 'd' };
  const view = render(<ViewLoadModal {...props} load={current as never} />);
  expect(screen.getByText('$3,200.00')).toBeTruthy();
  view.rerender(<ViewLoadModal {...props} load={{ ...current, settlementId: 'paid' } as never} />);
  expect(screen.getByText('$800.00')).toBeTruthy();
});
