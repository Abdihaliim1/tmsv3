// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id: 'l1', loadNumber: 'L1', status: 'available', rate: 1000, grandTotal: 1000, miles: 100, pickupDate: '2026-03-09', deliveryDate: '2026-03-10', updatedAt: '2026-03-01T00:00:00.000Z' }]);
  out.updateDocumentWithVersion = vi.fn(async () => { const e: any = new Error("\nevaluation error at L183:24 for 'update' @ L183, false for 'update' @ L183"); e.code = 'permission-denied'; throw e; });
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
import { alertOnce } from '../../services/notifications';

describe('T6t a save refused by the database rules shows one plain message', () => {
  it('no raw rules text, one alert, data rolled back', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    alert.mockClear();
    let err: any;
    await act(async () => { err = await ctx.updateLoad('l1', { rate: 1200 }).catch((e: any) => e); });
    alertOnce(err, err.message); // what the Loads page does in its catch
    const shown = alert.mock.calls.map(c => String(c[0]));
    expect(shown).toEqual(['You do not have permission to make this change, or the month is closed. Nothing was saved.']);
    expect(shown.join(' ')).not.toMatch(/evaluation error|L183/);
    expect(ctx.loads[0].rate).toBe(1000); // rolled back
  });
});
