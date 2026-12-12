/**
 * Closing and reopening a month (Codex 05).
 *
 * The close entry (with a snapshot of the month's numbers) and its audit entry are saved
 * together in ONE transaction, on the CURRENT saved company profile: only that month's key
 * is written, so another tab's settings are never replaced. Callers update the screen only
 * after this resolves, so a reload right after Close month never loses the close.
 */
import { collection, deleteField, doc, runTransaction, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';

export interface MonthCloseSnapshot {
  revenue: number;
  driverPay: number;
  operatingExpenses: number;
  factoringFees: number;
  dispatcherCost: number;
  netProfit: number;
}

export interface ClosedMonthEntry {
  closedAt: string;
  closedBy: string;
  note?: string;
  /** The month's P&L at the moment it was closed. */
  snapshot?: MonthCloseSnapshot;
}

interface Actor { uid: string; role: string }

const profileRef = (tenantId: string) => doc(db, `tenants/${tenantId}/settings/companyProfile`);
const auditRef = (tenantId: string) => doc(collection(db, `tenants/${tenantId}/auditLogs`));

function auditDoc(tenantId: string, actor: Actor, monthKey: string, action: 'CREATE' | 'UPDATE', summary: string,
  before: unknown, after: unknown, reason: string | null) {
  return {
    tenantId, actorUid: actor.uid, actorRole: actor.role, entityType: 'closedMonth', entityId: monthKey,
    action, summary, before: before ?? null, after: after ?? null, reason, metadata: null,
    userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'server',
    path: typeof window !== 'undefined' ? window.location.pathname : 'unknown',
    createdAt: serverTimestamp(), timestamp: new Date().toISOString(),
  };
}

const readClosed = (data: Record<string, unknown> | undefined) =>
  ({ ...((data?.closedMonths as Record<string, ClosedMonthEntry>) || {}) });

/** Close one month. Returns every closed month as saved. */
export async function closeMonthAtomic(tenantId: string, monthKey: string, entry: ClosedMonthEntry, actor: Actor)
  : Promise<Record<string, ClosedMonthEntry>> {
  if (!/^\d{4}-\d{2}$/.test(monthKey)) throw new Error('Pick a month to close.');
  const clean: ClosedMonthEntry = { closedAt: entry.closedAt, closedBy: entry.closedBy,
    ...(entry.note ? { note: entry.note } : {}), ...(entry.snapshot ? { snapshot: entry.snapshot } : {}) };
  return runTransaction(db, async tx => {
    const ref = profileRef(tenantId);
    const snap = await tx.get(ref);
    const closed = readClosed(snap.exists() ? snap.data() : undefined);
    if (closed[monthKey]) throw new Error(`${monthKey} is already closed.`);
    if (snap.exists()) tx.update(ref, { [`closedMonths.${monthKey}`]: clean, updatedAt: new Date().toISOString() });
    else tx.set(ref, { tenantId, closedMonths: { [monthKey]: clean }, updatedAt: new Date().toISOString() });
    tx.set(auditRef(tenantId), auditDoc(tenantId, actor, monthKey, 'CREATE', `Closed ${monthKey}`, null, clean, null));
    return { ...closed, [monthKey]: clean };
  });
}

/** Reopen one month with a reason. Returns every closed month as saved. */
export async function reopenMonthAtomic(tenantId: string, monthKey: string, reason: string, actor: Actor)
  : Promise<Record<string, ClosedMonthEntry>> {
  if (!reason.trim()) throw new Error('A reason is needed to reopen a month.');
  return runTransaction(db, async tx => {
    const ref = profileRef(tenantId);
    const snap = await tx.get(ref);
    const closed = readClosed(snap.exists() ? snap.data() : undefined);
    const before = closed[monthKey];
    if (!before) throw new Error(`${monthKey} is not closed.`);
    tx.update(ref, { [`closedMonths.${monthKey}`]: deleteField(), updatedAt: new Date().toISOString() });
    tx.set(auditRef(tenantId), auditDoc(tenantId, actor, monthKey, 'UPDATE', `Reopened ${monthKey}: ${reason.trim()}`,
      before, { reopenedReason: reason.trim() }, reason.trim()));
    delete closed[monthKey];
    return closed;
  });
}

/** Money lines that moved since the close (more than one cent). Empty when nothing changed. */
export function snapshotDrift(snapshot: MonthCloseSnapshot | undefined, now: MonthCloseSnapshot)
  : Array<{ line: keyof MonthCloseSnapshot; atClose: number; now: number }> {
  if (!snapshot) return [];
  return (Object.keys(now) as Array<keyof MonthCloseSnapshot>)
    .filter(k => typeof snapshot[k] === 'number' && Math.abs((snapshot[k] as number) - now[k]) > 0.01)
    .map(k => ({ line: k, atClose: snapshot[k] as number, now: now[k] }));
}
