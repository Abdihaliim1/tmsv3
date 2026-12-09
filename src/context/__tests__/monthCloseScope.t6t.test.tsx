// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';
import React from 'react';
import { render, waitFor, act } from '@testing-library/react';
const h = vi.hoisted(() => ({ saved: [] as any[] }));
vi.mock('../../services/firestoreService', async (orig) => {
  const m: any = await orig();
  const out: any = { ...m };
  for (const k of Object.keys(m)) if (k.startsWith('load')) out[k] = vi.fn(async () => []);
  out.loadLoads = vi.fn(async () => [{ id: 'l1', loadNumber: 'C1-01-03', status: 'delivered', driverId: 'd1', rate: 1727, fscAmount: 158.25, grandTotal: 1885.25, miles: 633, pickupDate: '2026-01-09', deliveryDate: '2026-01-10', updatedAt: '2026-01-10T00:00:00.000Z', documents: [{ id: 'p', type: 'POD', url: 'https://x/pod.pdf', fileName: 'pod.pdf' }, { id: 'b', type: 'BOL', url: 'https://x/bol.pdf', fileName: 'bol.pdf' }] }]);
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
const company = vi.hoisted(() => ({ companyProfile: { closedMonths: { '2026-01': { closedAt: 'x', closedBy: 'admin', note: 'P&L checked' } } } }));
vi.mock('../CompanyContext', () => ({ useOptionalCompany: () => company, useCompany: () => company }));
import { TMSProvider, useTMS } from '../TMSContext';

describe('T6t month close locks the money, not the follow-up work', () => {
  it('January closed: rate change refused once; funding and invoicing a January load still work', async () => {
    const alert = vi.spyOn(window, 'alert').mockImplementation(() => {});
    let ctx: any;
    const Grab = () => { ctx = useTMS(); return null; };
    render(<TMSProvider tenantId="t1"><Grab /></TMSProvider>);
    await waitFor(() => expect(ctx?.loads.length).toBe(1));
    h.saved.length = 0;
    const err = await ctx.updateLoad('l1', { rate: 2000 }).catch((e: any) => e);
    expect(String(err?.message)).toBe('January 2026 is closed. An admin must reopen it first.');
    expect(err.userNotified).toBe(true);
    expect(alert.mock.calls.filter(c => String(c[0]).includes('is closed')).length).toBe(1);
    expect(h.saved.length).toBe(0);
    // Funding arrives in February for the January load: allowed.
    await act(async () => { await ctx.updateLoad('l1', { factoringStatus: 'funded', actualReceived: 1838.12 }, 'Factoring: Mark Load Funded'); });
    expect(h.saved[h.saved.length - 1].factoringStatus).toBe('funded');
    // Billing it is allowed; cancelling it is not.
    await act(async () => { await ctx.updateLoadStatus('l1', 'invoiced', { changedByName: 'A', changedByRole: 'admin' }); });
    expect(h.saved[h.saved.length - 1].status).toBe('invoiced');
    alert.mockRestore();
  });
});
