// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import CompactAlertsWidget from '../CompactAlertsWidget';

afterEach(() => { vi.useRealTimers(); });

describe('T6t Dashboard alerts: a late load shows even among many Missing POD alerts (bug 5)', () => {
  it('5 delivered loads without POD and 1 late dispatched load: the late load is in the top 3', () => {
    vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 11, 9, 10));
    const delivered = Array.from({ length: 5 }, (_, i) => ({ id: `d${i}`, loadNumber: `DL-${i}`, status: 'delivered', deliveryDate: '2026-12-08', pickupDate: '2026-12-07', rate: 1000, documents: [] }));
    const late = { id: 'late', loadNumber: 'OD-01-09', status: 'dispatched', deliveryDate: '2026-01-30', pickupDate: '2026-01-29', rate: 2000, documents: [] };
    render(<CompactAlertsWidget loads={[...delivered, late] as never} invoices={[]} />);
    expect(screen.getByText('Late: OD-01-09 not delivered')).toBeTruthy();
  });
});
