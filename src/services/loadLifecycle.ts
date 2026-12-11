/**
 * Load lifecycle — legal status transitions and helpers.
 */

import { Load, LoadStatus } from '../types';
import { isTonuLoad } from './businessLogic';

/** TONU billing must go through a linked invoice and its payment, never a manual status edit. */
export function tonuBillingMessage(load: Load, next?: LoadStatus): string | undefined {
  if (!next || next === load.status || !isTonuLoad(load)) return;
  if (next === LoadStatus.Invoiced) return 'Use Create Invoice to bill this TONU load.';
  if (next === LoadStatus.Paid) return 'Record the payment on the linked TONU invoice.';
}

const ALLOWED_TRANSITIONS: Record<LoadStatus, LoadStatus[]> = {
  // Owner rule: TONU only once a truck was sent (Dispatched), never before or after pickup.
  [LoadStatus.Available]: [LoadStatus.Dispatched, LoadStatus.Cancelled],
  [LoadStatus.Dispatched]: [
    LoadStatus.InTransit,
    LoadStatus.Delivered,
    LoadStatus.Cancelled,
    LoadStatus.TONU,
  ],
  [LoadStatus.InTransit]: [LoadStatus.Delivered, LoadStatus.Cancelled],
  [LoadStatus.Delivered]: [
    LoadStatus.DeliveredWithBOL,
    LoadStatus.Invoiced,
    LoadStatus.Completed,
    LoadStatus.Cancelled,
  ],
  [LoadStatus.DeliveredWithBOL]: [LoadStatus.Invoiced, LoadStatus.Completed],
  [LoadStatus.Invoiced]: [LoadStatus.Paid],
  [LoadStatus.Paid]: [],
  [LoadStatus.Completed]: [LoadStatus.Invoiced, LoadStatus.Paid],
  [LoadStatus.Cancelled]: [],
  [LoadStatus.TONU]: [LoadStatus.Invoiced, LoadStatus.Cancelled],
};

/** Terminal / financial statuses that must not be jumped into from early lifecycle. */
const FINANCIAL_OR_TERMINAL: LoadStatus[] = [
  LoadStatus.Delivered,
  LoadStatus.DeliveredWithBOL,
  LoadStatus.Invoiced,
  LoadStatus.Paid,
  LoadStatus.Completed,
  LoadStatus.Cancelled,
  LoadStatus.TONU,
];

/** Owner rule: a delivered load can be cancelled only by an admin. */
export function isAdminOnlyTransition(from: LoadStatus | string, to: LoadStatus | string): boolean {
  return from === LoadStatus.Delivered && to === LoadStatus.Cancelled;
}

/**
 * The accountant moves a load only along the billing steps (same list as
 * accountantStatusOk in firestore.rules). Dispatch steps and cancelling are not theirs.
 */
const ACCOUNTANT_MOVES = new Set([
  'delivered>invoiced', 'delivered_with_bol>invoiced', 'completed>invoiced', 'tonu>invoiced',
  'invoiced>paid', 'completed>paid',
  'delivered>delivered_with_bol', 'delivered>completed', 'delivered_with_bol>completed',
]);
export function isAccountantMove(from: LoadStatus | string, to: LoadStatus | string): boolean {
  return from === to || ACCOUNTANT_MOVES.has(`${from}>${to}`);
}

/**
 * Current status plus legally allowed next statuses (for status dropdowns).
 * Pass the user's role to hide admin-only moves from other roles.
 */
export function getAllowedLoadStatusOptions(from: LoadStatus | string, role?: string): LoadStatus[] {
  const fromStatus = from as LoadStatus;
  const next = (ALLOWED_TRANSITIONS[fromStatus] || []).filter(
    to => canTransitionLoadStatus(fromStatus, to, role).ok
  );
  const options = [fromStatus, ...next];
  return Array.from(new Set(options));
}

export function canTransitionLoadStatus(
  from: LoadStatus | string,
  to: LoadStatus | string,
  role?: string
): { ok: boolean; reason?: string } {
  if (from === to) return { ok: true };
  if (role !== undefined && role !== 'admin' && isAdminOnlyTransition(from, to)) {
    return { ok: false, reason: 'Only an admin can cancel a delivered load.' };
  }
  if (role !== undefined && !['admin', 'dispatcher', 'accountant'].includes(role)) {
    return { ok: false, reason: 'You do not have permission to change the load status.' };
  }
  if (role === 'dispatcher' && (to === LoadStatus.Invoiced || to === LoadStatus.Paid)) {
    return { ok: false, reason: 'Only an admin or accountant can invoice or record payment.' };
  }
  if (role === 'accountant' && !isAccountantMove(from, to)) {
    return { ok: false, reason: 'An accountant can only invoice, record payment or close a delivered load.' };
  }

  const fromStatus = from as LoadStatus;
  const toStatus = to as LoadStatus;
  const allowed = ALLOWED_TRANSITIONS[fromStatus];

  if (!allowed) {
    return { ok: false, reason: `Unknown current status: ${from}` };
  }

  if (!allowed.includes(toStatus)) {
    // Explicitly block skipping ahead to delivered/paid/completed/cancelled from available
    if (
      fromStatus === LoadStatus.Available &&
      FINANCIAL_OR_TERMINAL.includes(toStatus) &&
      toStatus !== LoadStatus.Cancelled
    ) {
      return {
        ok: false,
        reason: `Cannot move load from Available directly to ${to}. Dispatch the load first.`,
      };
    }
    return {
      ok: false,
      reason: `Illegal status transition: ${from} → ${to}. Allowed: ${allowed.join(', ') || 'none'}.`,
    };
  }

  return { ok: true };
}

export function isInvoiceLinked(
  loadId: string,
  invoiceId: string | undefined,
  invoices: Array<{ id: string; loadId?: string; loadIds?: string[] }>
): boolean {
  if (invoiceId && invoiceId !== 'pending') return true;
  return invoices.some(
    inv => inv.loadId === loadId || (Array.isArray(inv.loadIds) && inv.loadIds.includes(loadId))
  );
}
