// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render } from '@testing-library/react';
const ctx = vi.hoisted(() => ({
  tms: { employees: [], drivers: [], factoringCompanies: [{ id: 'fc-1', name: 'Test Factor A', feePercentage: 2.5 }], brokers: [], trucks: [], trailers: [], addBroker: () => undefined },
  company: { companyProfile: { name: 'Test' } as Record<string, unknown> },
}));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ctx.tms }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ctx.company }));
import AddLoadModal from '../AddLoadModal';

const box = (c: HTMLElement) => c.querySelector<HTMLInputElement>('#isFactored')!;

describe('T6t a new load follows the "We factor every load" setting', () => {
  it('setting off: the new load starts not factored', () => {
    ctx.company.companyProfile = { name: 'Test', factorAllLoads: false };
    const { container } = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(box(container).checked).toBe(false);
  });
  it('setting on, or never set (the default): factored as before', () => {
    ctx.company.companyProfile = { name: 'Test', factorAllLoads: true };
    const a = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(box(a.container).checked).toBe(true);
    a.unmount();
    ctx.company.companyProfile = { name: 'Test' };
    const b = render(<AddLoadModal isOpen onClose={vi.fn()} onSubmit={vi.fn()} />);
    expect(box(b.container).checked).toBe(true);
  });
});
