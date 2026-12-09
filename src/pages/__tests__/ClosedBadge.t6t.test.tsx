// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { monthKeysBetween } from '../../services/monthClose';
const now = new Date();
const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
const company = vi.hoisted(() => ({ companyProfile: { companyName: 'Test Co', iftaRates: {}, closedMonths: {} as Record<string, unknown> } }));
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({ loads: [], trips: [], trucks: [], drivers: [], employees: [], expenses: [] }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => company, useOptionalCompany: () => company }));
vi.mock('../../components/IFTAReportPanel', () => ({ default: () => null }));
import { StateMilesReport } from '../ReportsCombined';

describe('T6t reports show a Closed badge for a closed month', () => {
  it('monthly report: badge only when the shown month is closed', () => {
    company.companyProfile.closedMonths = {};
    const { unmount } = render(<StateMilesReport onBack={() => {}} title="IRP - State Miles" />);
    expect(screen.queryByText('Closed')).toBeNull();
    unmount();
    company.companyProfile.closedMonths = { [key(now)]: { closedAt: 'x', closedBy: 'a', note: '' } };
    render(<StateMilesReport onBack={() => {}} title="IRP - State Miles" />);
    expect(screen.getByText('Closed')).toBeTruthy();
  });
  it('month keys across a date range (used by the P&L badge)', () => {
    expect(monthKeysBetween('2025-11-15', '2026-02-01')).toEqual(['2025-11', '2025-12', '2026-01', '2026-02']);
  });
});
