// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({ drivers: [], trucks: [], trailers: [], employees: [], updateLoad: vi.fn() }) }));
import DriverAssignmentModal from '../DriverAssignmentModal';
describe('T6t driver assignment pickup date', () => {
  it('shows the pickup date as the local calendar day', () => {
    render(<DriverAssignmentModal isOpen onClose={() => {}} load={{ id:'l1', loadNumber:'L1', pickupDate:'2026-12-04', originCity:'A', destCity:'B' } as never} />);
    const p = screen.getByText('Pickup:').closest('p')!;
    expect(p.textContent).toContain('Dec 4, 2026');
  });
});
