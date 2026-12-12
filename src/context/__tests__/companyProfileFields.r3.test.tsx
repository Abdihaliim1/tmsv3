// @vitest-environment jsdom
// Codex 05: a settings save writes only the fields it changes.
import React from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, waitFor, act } from '@testing-library/react';

// A small stand-in for Firestore that behaves like the real one for set options:
// merge deep-merges maps (keys are never removed); mergeFields replaces the listed fields.
const store = vi.hoisted(() => ({ data: {} as Record<string, any> }));
vi.mock('firebase/firestore', () => {
  const deepMerge = (a: any, b: any): any => {
    const out = { ...a };
    for (const [k, v] of Object.entries(b)) out[k] = v && typeof v === 'object' && !Array.isArray(v) && a?.[k] && typeof a[k] === 'object' ? deepMerge(a[k], v) : v;
    return out;
  };
  return {
    doc: () => ({}),
    getDoc: async () => ({ exists: () => true, data: () => JSON.parse(JSON.stringify(store.data)) }),
    setDoc: async (_ref: unknown, value: any, opts?: { merge?: boolean; mergeFields?: string[] }) => {
      // Like Firestore: undefined anywhere is refused.
      if (JSON.stringify(value, (_k, v) => (v === undefined ? '__UNDEF__' : v)).includes('__UNDEF__')) throw new Error('Unsupported field value: undefined');
      if (opts?.mergeFields) { for (const f of opts.mergeFields) store.data[f] = JSON.parse(JSON.stringify(value[f])); }
      else if (opts?.merge) store.data = deepMerge(store.data, JSON.parse(JSON.stringify(value)));
      else store.data = JSON.parse(JSON.stringify(value));
    },
  };
});
vi.mock('../../lib/firebase', () => ({ db: {} }));
vi.mock('../TenantContext', () => ({ useTenant: () => ({ activeTenantId: 'co' }) }));
import { CompanyProvider, useCompany } from '../CompanyContext';

describe('R3-05 a settings save from an older screen copy keeps closed months', () => {
  it('another tab closed March after this screen loaded; saving the phone number keeps March closed', async () => {
    store.data = { companyName: 'Co', phone: '1', closedMonths: { '2026-01': { closedAt: 'x', closedBy: 'a' } } };
    let ctx: any;
    const Grab = () => { ctx = useCompany(); return null; };
    render(<CompanyProvider><Grab /></CompanyProvider>);
    await waitFor(() => expect(ctx?.companyProfile.companyName).toBe('Co'));
    // Another tab closes March in the database.
    store.data.closedMonths = { ...store.data.closedMonths, '2026-03': { closedAt: 'z', closedBy: 'b' } };
    await act(async () => { await ctx.updateCompanyProfile({ phone: '2' }); });
    expect(store.data.phone).toBe('2');
    expect(Object.keys(store.data.closedMonths).sort()).toEqual(['2026-01', '2026-03']);
  });
});
