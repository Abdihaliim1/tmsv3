// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id: 'l1', loadNumber: 'C1-01-03', status: 'delivered', driverId: 'd1', rate: 2000, fscAmount: 200, grandTotal: 2200, miles: 800, dispatcherId: 'D1', dispatcherCommissionType: 'percentage', dispatcherCommissionRate: 10, dispatcherCommissionAmount: 220, pickupDate: '2026-01-09', deliveryDate: '2026-01-10', updatedAt: '2026-01-10T00:00:00.000Z', documents: [{ id: 'p', type: 'POD', url: 'https://x/pod.pdf', fileName: 'pod.pdf' }, { id: 'b', type: 'BOL', url: 'https://x/bol.pdf', fileName: 'bol.pdf' }] }]);
  out.loadEmployeesForUser = vi.fn(async () => [{ id: 'D1', firstName: 'Disp', lastName: 'One', employeeType: 'dispatcher', dispatcherCommissionType: 'percentage', dispatcherCommissionRate: 10, status: 'active' }, { id: 'D2', firstName: 'Disp', lastName: 'Two', employeeType: 'dispatcher', dispatcherCommissionType: 'flat_fee', dispatcherCommissionRate: 50, status: 'active' }]);
  out.saveLoad = vi.fn(async (_t: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  out.saveDocument = vi.fn(async () => {});
  out.updateDocumentWithVersion = vi.fn(async (_t: string, _c: string, l: any) => { h.saved.push(JSON.parse(JSON.stringify(l))); });
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn(async () => {}), releaseUniqueKey: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
const company = vi.hoisted(() => ({ companyProfile: {} }));
vi.mock('../CompanyContext', () => ({ useOptionalCompany: () => company, useCompany: () => company }));
import { TMSProvider, useTMS } from '../TMSContext';

describe('T6t a saved edit keeps the dispatcher commission right', () => {
  it('rate 2,000 -> 2,500 stores 270 (was left at 220); switching to D2 stores the flat 50', async () => {
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await waitFor(() => expect(ctx.employees.length).toBe(2));
    await act(async () => { await ctx.updateLoad('l1', { rate: 2500 }, 'rate change'); });
    expect(h.saved[h.saved.length - 1].dispatcherCommissionAmount).toBe(270);
    await act(async () => { await ctx.updateLoad('l1', { dispatcherId: 'D2' }, 'dispatcher change'); });
    const last = h.saved[h.saved.length - 1];
    expect([last.dispatcherCommissionType, last.dispatcherCommissionAmount, last.dispatcherName]).toEqual(['flat_fee', 50, 'Disp Two']);
  });
});
