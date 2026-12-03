// @vitest-environment jsdom
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
vi.mock('../../context/TMSContext', () => ({ useTMS: () => ({
  plannedLoads: [], addPlannedLoad:vi.fn(), updatePlannedLoad:vi.fn(), deletePlannedLoad:vi.fn(),
  drivers: [], trucks: [], trailers: [], employees: [], customers: [], addCustomer:vi.fn(),
  dispatchPlannedLoadsToTrip:vi.fn(), setPendingDispatchLoadIds:vi.fn(),
}) }));
vi.mock('../../context/TenantContext', () => ({ useTenant: () => ({ activeTenantId:'test-company' }) }));
vi.mock('../../context/AuthContext', () => ({ useAuth: () => ({ user:{ uid:'a1', role:'admin' } }) }));
vi.mock('../../context/CompanyContext', () => ({ useCompany: () => ({ companyProfile:{ name:'Test' } }) }));
import LoadPlanner from '../LoadPlanner';
describe('T5v planner focus return', () => {
  it('returns focus to Add Planned Load after Escape', async () => {
    vi.spyOn(window, 'requestAnimationFrame').mockImplementation(cb => { cb(0); return 0; });
    render(<LoadPlanner />);
    const add = screen.getAllByRole('button', { name:/Add Planned Load/i })[0];
    add.focus();
    fireEvent.click(add);
    await new Promise(r => setTimeout(r, 50));
    const first = document.activeElement as HTMLElement;
    expect(first.tagName).toMatch(/INPUT|SELECT|TEXTAREA/);
    fireEvent.keyDown(first, { key:'Escape' });
    await waitFor(() => expect(document.activeElement).toBe(screen.getAllByRole('button', { name:/Add Planned Load/i })[0]));
  });
});
