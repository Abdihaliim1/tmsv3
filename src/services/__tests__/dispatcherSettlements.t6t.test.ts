import { describe, it, expect, vi } from 'vitest';
const calls = vi.hoisted(() => ({ wheres: [] as string[] }));
vi.mock('firebase/firestore', async (orig) => {
  const m: any = await orig();
  return {
    ...m,
    collection: vi.fn(() => ({})),
    where: vi.fn((f: string, op: string, v: string) => { calls.wheres.push(`${f}${op}${v}`); return `${f}${op}${v}`; }),
    query: vi.fn((_c: unknown, w: string) => w),
    getDocs: vi.fn(async (q: string) => ({
      docs: q === 'userId==disp-uid'
        ? [{ id: 'own', data: () => ({ type: 'dispatcher', userId: 'disp-uid', createdAt: '2026-12-01' }) }]
        : q === 'type==driver'
          ? [{ id: 'drv', data: () => ({ type: 'driver', driverId: 'd1', createdAt: '2026-12-02' }) }]
          : [],
    })),
  };
});
vi.mock('../firebase', () => ({ db: {}, auth: {}, storage: {} }));
import { loadSettlementsForUser } from '../firestoreService';

describe('T6t dispatchers load driver settlements too (owner setting)', () => {
  it('dispatcher gets own commission settlements plus driver settlements', async () => {
    const list = await loadSettlementsForUser('t1', 'dispatcher', 'disp-uid');
    expect(list.map(s => s.id).sort()).toEqual(['drv', 'own']);
    expect(calls.wheres).toContain('type==driver');
  });
  it('driver role: only own', async () => {
    calls.wheres.length = 0;
    const list = await loadSettlementsForUser('t1', 'driver', 'disp-uid');
    expect(calls.wheres).not.toContain('type==driver');
    expect(list.map(s => s.id)).toEqual(['own']);
  });
});
