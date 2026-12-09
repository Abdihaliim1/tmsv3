// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id: 'l1', loadNumber: 'L1', status: 'delivered', rate: 1000, grandTotal: 1000, miles: 100, pickupDate: '2026-03-09', deliveryDate: '2026-03-10', updatedAt: '2026-03-01T00:00:00.000Z' }]);
  out.updateDocumentWithVersion = vi.fn(async () => {});
  out.saveDocument = vi.fn(async () => {});
  return out;
});
vi.mock('../../services/brokerSeed', () => ({ autoSeedBrokers: vi.fn(async () => []) }));
vi.mock('../../services/customerSeed', () => ({ autoSeedCustomers: vi.fn(async () => []) }));
vi.mock('../../services/factoringCompanySeed', () => ({ autoSeedFactoringCompanies: vi.fn(async () => []) }));
vi.mock('../../data/audit', () => ({ auditCreate: vi.fn(async () => {}), auditUpdate: vi.fn(async () => {}), auditStatusChange: vi.fn(async () => {}), auditAdjustment: vi.fn(async () => {}), writeAuditLog: vi.fn(async () => {}) }));
vi.mock('../../services/uniqueKeyService', () => ({ claimUniqueKey: vi.fn(async () => {}), releaseUniqueKey: vi.fn(async () => {}) }));
vi.mock('../AuthContext', () => ({ useAuth: () => ({ user: { uid: 'u1', role: 'admin', email: 'a@t' } }) }));
import { TMSProvider, useTMS } from '../TMSContext';
import * as fs from '../../services/firestoreService';

describe('T6t the delivered load change log records only real changes', () => {
  it('blank form fields (missing before, empty now) are not logged; the status change is', async () => {
    vi.spyOn(window, 'alert').mockImplementation(() => {});
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    await act(async () => { await ctx.updateLoad('l1', { status: 'cancelled', notes: '', bolNumber: '', trailerNumber: null }, 'Customer cancelled'); });
    const calls = (fs.updateDocumentWithVersion as any).mock.calls;
    const saved = calls[calls.length - 1].find((a: any) => a && typeof a === 'object' && Array.isArray(a.adjustmentLog));
    expect(saved).toBeTruthy();
    expect(saved.adjustmentLog.map((e: any) => e.field)).toEqual(['status']);
    expect(saved.adjustmentLog[0].reason).toBe('Customer cancelled');
  });
});
