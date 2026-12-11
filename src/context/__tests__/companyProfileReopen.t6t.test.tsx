// @vitest-environment jsdom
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

describe('T6t reopening a closed month is saved (tester: January closed again after reload)', () => {
  it('removing 2026-01 from closedMonths removes it in the database, other months stay', async () => {
    store.data = { companyName: 'Co', closedMonths: { '2026-01': { closedAt: 'x', closedBy: 'a' }, '2026-02': { closedAt: 'y', closedBy: 'a' } } };
    let ctx: any;
    const Grab = () => { ctx = useCompany(); return null; };
    render(<CompanyProvider><Grab /></CompanyProvider>);
    await waitFor(() => expect(Object.keys(ctx.companyProfile.closedMonths || {})).toHaveLength(2));
    const next = { ...ctx.companyProfile.closedMonths };
    delete next['2026-01'];
    await act(async () => { await ctx.updateCompanyProfile({ closedMonths: next }); });
    expect(Object.keys(store.data.closedMonths)).toEqual(['2026-02']);
    expect(store.data.companyName).toBe('Co');
  });
  it('closing a month with no note is saved (an undefined note used to make the save fail silently)', async () => {
    store.data = { companyName: 'Co' };
    let ctx: any;
    const Grab = () => { ctx = useCompany(); return null; };
    render(<CompanyProvider><Grab /></CompanyProvider>);
    await waitFor(() => expect(ctx?.companyProfile.companyName).toBe('Co'));
    await act(async () => { await ctx.updateCompanyProfile({ closedMonths: { '2026-10': { closedAt: 'x', closedBy: 'a', note: undefined } } }); });
    expect(store.data.closedMonths).toEqual({ '2026-10': { closedAt: 'x', closedBy: 'a' } });
  });
});
