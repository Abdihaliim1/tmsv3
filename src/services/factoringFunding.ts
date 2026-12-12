import { formatLocalDate, parseLocalOrDateTime } from '../utils/dateOnly';
/**
 * Per-load factoring funding — independent of customer invoice.status.
 */

import { Load, Invoice, LoadFactoringStatus, InvoiceStatus } from '../types';
import { allocateInvoiceFee, InvoiceFeesByLoad } from './loadAllocation';
import { isTonuLoad, getLoadRevenue, resolveDefaultFactoringPercent, getInvoiceFeeAllocations } from './businessLogic';

function roundMoney(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

/**
 * Gross amount submitted to factoring (fee base).
 * Writers historically stored *net* in factoredAmount — detect that and use revenue instead
 * so fees are never applied twice ($1800 → $1755 → $1711).
 */
export function getLoadFactoredAmount(load: Load): number {
  const revenue = roundMoney(getLoadRevenue(load));
  if (isTonuLoad(load)) return revenue;
  if (!(revenue > 0)) {
    const stored = Number(load.factoredAmount) || 0;
    return stored > 0 ? roundMoney(stored) : 0;
  }

  const stored = Number(load.factoredAmount) || 0;
  if (!(stored > 0)) return revenue;

  const pct =
    Number(load.factoringFeePercent) ||
    resolveDefaultFactoringPercent();
  const impliedNet = roundMoney(revenue * (1 - pct / 100));
  // Legacy: factoredAmount was saved as net (revenue − fee)
  if (Math.abs(stored - impliedNet) < 0.02 || stored < revenue - 0.005) {
    return revenue;
  }
  return roundMoney(stored);
}

export function getLoadFeePercent(
  load: Load,
  invoice?: Invoice | null,
  companyFeePercent?: number
): number {
  let pct =
    Number(load.factoringFeePercent) ||
    Number(invoice?.factoringFeePercent) ||
    Number(companyFeePercent) ||
    0;
  if (pct <= 0) pct = resolveDefaultFactoringPercent();
  if (pct > 100) pct = 100;
  return pct;
}

/** The complete invoice allocation takes priority, even on a filtered screen. */
export function getLoadAllocatedFee(
  load: Load,
  invoice?: Invoice | null,
  companyFeePercent?: number,
  invoiceFeesByLoad?: InvoiceFeesByLoad
): number {
  const allocated = invoiceFeesByLoad?.get(load.id);
  if (allocated != null) return allocated;
  const amount = getLoadFactoredAmount(load);
  if (amount <= 0) return 0;
  const pct = getLoadFeePercent(load, invoice, companyFeePercent);
  if (invoice && (invoice.loadId === load.id || invoice.loadIds?.includes(load.id))) {
    return allocateInvoiceFee(invoice, [{ loadId: load.id, revenue: amount }], pct)[0].amount;
  }
  return roundMoney(amount * (pct / 100));
}

export function getLoadExpectedNet(
  load: Load,
  invoice?: Invoice | null,
  companyFeePercent?: number,
  invoiceFeesByLoad?: InvoiceFeesByLoad
): number {
  return roundMoney(
    getLoadFactoredAmount(load) - getLoadAllocatedFee(load, invoice, companyFeePercent, invoiceFeesByLoad)
  );
}

export function isLoadFunded(load: Load): boolean {
  if (load.factoringStatus === 'funded') return true;
  if (load.paymentReceived === true) return true;
  return false;
}

export function isLoadHeld(load: Load): boolean {
  return load.factoringStatus === 'held' || load.factoringStatus === 'rejected';
}

/** Resolve display/status for a factored load (never from invoice.status alone). */
export function getLoadFactoringStatus(load: Load): LoadFactoringStatus {
  if (load.factoringStatus) return load.factoringStatus;
  if (load.paymentReceived) return 'funded';
  // isFactored / company alone does NOT mean submitted — only explicit submit signals
  if (load.factoringInvoiceId || load.factoringPaymentReference) return 'submitted';
  if (load.factoredDate && (load.invoiceId || load.status === 'invoiced' || load.status === 'paid')) {
    return 'submitted';
  }
  if (load.isFactored || load.factoringCompanyId) return 'not_submitted';
  return 'not_submitted';
}

export function getLoadActualReceived(
  load: Load, invoice?: Invoice | null, companyFeePercent?: number, invoiceFeesByLoad?: InvoiceFeesByLoad
): number {
  if (!isLoadFunded(load)) return 0;
  const amount = Number(load.actualReceived ?? load.paymentAmount) || 0;
  if (amount > 0) return roundMoney(amount);
  return getLoadExpectedNet(load, invoice, companyFeePercent, invoiceFeesByLoad);
}

export type FactoredLoadsSummary = {
  totalFactoredAmount: number;
  expectedFees: number;
  expectedNet: number;
  actualNetReceived: number;
  fundedLoads: number;
  pendingLoads: number;
  heldLoads: number;
  totalLoads: number;
};

export function summarizeFactoredLoads(
  items: Array<{ load: Load; invoice?: Invoice | null; feePercent?: number }>,
  invoiceFeesByLoad?: InvoiceFeesByLoad
): FactoredLoadsSummary {
  let totalFactoredAmount = 0;
  let expectedFees = 0;
  let actualNetReceived = 0;
  let fundedLoads = 0;
  let pendingLoads = 0;
  let heldLoads = 0;

  const fees = invoiceFeesByLoad ?? getInvoiceFeeAllocations(
    items.map(i => i.load),
    [...new Map(items.filter(i => i.invoice).map(i => [i.invoice!.id, i.invoice!])).values()],
  );
  items.forEach(({ load, invoice, feePercent }) => {
    totalFactoredAmount += getLoadFactoredAmount(load);
    expectedFees += getLoadAllocatedFee(load, invoice, feePercent, fees);
    if (isLoadHeld(load)) heldLoads += 1;
    else if (isLoadFunded(load)) {
      fundedLoads += 1;
      actualNetReceived += getLoadActualReceived(load, invoice, feePercent, fees);
    } else pendingLoads += 1;
  });

  totalFactoredAmount = roundMoney(totalFactoredAmount);
  expectedFees = roundMoney(expectedFees);
  const expectedNet = roundMoney(totalFactoredAmount - expectedFees);

  return {
    totalFactoredAmount,
    expectedFees,
    expectedNet,
    actualNetReceived: roundMoney(actualNetReceived),
    fundedLoads,
    pendingLoads,
    heldLoads,
    totalLoads: items.length,
  };
}

export function buildMarkLoadFundedPatch(
  load: Load,
  invoice?: Invoice | null,
  companyFeePercent?: number,
  paymentReference?: string,
  /** The day the factor paid (YYYY-MM-DD). Today when not given. */
  fundedDate?: string,
  invoiceFeesByLoad?: InvoiceFeesByLoad
): Partial<Load> {
  const factoredAmount = getLoadFactoredAmount(load);
  const feePercentage = getLoadFeePercent(load, invoice, companyFeePercent);
  const allocatedFee = getLoadAllocatedFee(load, invoice, companyFeePercent, invoiceFeesByLoad);
  const expectedNet = roundMoney(factoredAmount - allocatedFee);
  // Noon local time of the funding day, so the date never shifts with time zones.
  const now = fundedDate && /^\d{4}-\d{2}-\d{2}$/.test(fundedDate)
    ? new Date(`${fundedDate}T12:00:00`).toISOString()
    : new Date().toISOString();

  return {
    isFactored: true,
    factoringStatus: 'funded',
    factoredAmount,
    factoringFeePercent: feePercentage,
    factoringFee: allocatedFee,
    expectedNet,
    actualReceived: expectedNet,
    paymentReceived: true,
    paymentAmount: expectedNet,
    paymentReceivedDate: fundedDate && /^\d{4}-\d{2}-\d{2}$/.test(fundedDate) ? fundedDate : formatLocalDate(new Date(now)),
    fundedAt: now,
    factoringPaymentReference: paymentReference || 'Factoring',
    factoringCompanyId: load.factoringCompanyId || invoice?.factoringCompanyId,
    factoringCompanyName: load.factoringCompanyName || invoice?.factoringCompanyName,
    factoringInvoiceId: invoice?.id || load.factoringInvoiceId || load.invoiceId,
  };
}

export function buildMarkLoadHeldPatch(_reason?: string): Partial<Load> {
  return {
    factoringStatus: 'held',
    paymentReceived: false,
    paymentAmount: 0,
    actualReceived: 0,
  };
}

export type DerivedInvoiceFunding = {
  status: InvoiceStatus;
  fundingStatus: NonNullable<Invoice['fundingStatus']>;
  paidAmount: number;
  factorFundedDate?: string;
  paidAt?: string;
  paymentMethod?: string;
  paymentReference?: string;
};

/**
 * Derive invoice AR + funding status from sibling loads' per-load funding.
 * Never marks Paid unless every included load is funded (and none held/rejected).
 */
export function deriveInvoiceFundingFromLoads(
  invoice: Invoice,
  loads: Load[]
): DerivedInvoiceFunding {
  const ids = new Set<string>();
  if (invoice.loadId) ids.add(invoice.loadId);
  (invoice.loadIds || []).forEach(id => ids.add(id));

  const siblings = loads.filter(l => ids.has(l.id));
  if (siblings.length === 0) {
    return {
      status: invoice.status === 'paid' ? 'pending' : invoice.status,
      fundingStatus: invoice.fundingStatus || 'submitted',
      paidAmount: 0,
    };
  }

  const funded = siblings.filter(isLoadFunded);
  const held = siblings.filter(isLoadHeld);
  const fees = getInvoiceFeeAllocations(siblings, [invoice]);
  const actual = roundMoney(funded.reduce((s, l) => s + getLoadActualReceived(l, invoice, undefined, fees), 0));

  if (held.length > 0 && funded.length > 0) {
    return {
      status: 'partial',
      fundingStatus: 'approved',
      paidAmount: actual,
    };
  }
  if (held.length > 0 && funded.length === 0) {
    return {
      status: 'pending',
      fundingStatus: 'submitted',
      paidAmount: 0,
    };
  }
  if (funded.length === 0) {
    return {
      status: 'pending',
      fundingStatus: 'submitted',
      paidAmount: 0,
    };
  }
  if (funded.length < siblings.length) {
    return {
      status: 'partial',
      fundingStatus: 'approved',
      paidAmount: actual,
    };
  }

  // All funded
  const fundedAt =
    funded
      .map(l => l.fundedAt || l.paymentReceivedDate)
      .filter(Boolean)
      .sort()
      .slice(-1)[0] || new Date().toISOString();

  const fundedDay = parseLocalOrDateTime(fundedAt);
  return {
    status: 'paid',
    fundingStatus: 'funded',
    paidAmount: actual,
    factorFundedDate: fundedDay ? formatLocalDate(fundedDay) : undefined,
    paidAt: fundedAt,
    paymentMethod: 'Factoring',
    paymentReference: 'Factored',
  };
}

export function buildFactoringTransactionPatch(invoice: Invoice, nextLoads: Load[]) {
  const derived = deriveInvoiceFundingFromLoads(invoice, nextLoads);
  return {
    fundingStatus: derived.fundingStatus,
    fundedDate: derived.factorFundedDate,
    netFundedAmount: derived.paidAmount,
  };
}

export function buildInvoiceSyncFromFactoringTx(invoice: Invoice | undefined | null, tx: any): Partial<Invoice> | null {
  if (!invoice || invoice.status === 'paid') return null;
  return {
    fundingStatus: tx.fundingStatus,
    factorFundedDate: tx.fundedDate,
    factorCustomerPaidDate: tx.customerPaidDate,
    factorSubmittedDate: tx.submittedDate,
    factoringFee: tx.feeAmount,
    netFundedAmount: tx.netFundedAmount,
  };
}

export function buildInvoiceFundingMenuPatch(invoice: Invoice, chosenStatus: string, nextLoads: Load[], today: Date = new Date()): Partial<Invoice> | null {
  if (invoice.status === 'paid') return null;
  const ids = invoice.loadIds || (invoice.loadId ? [invoice.loadId] : []);
  if (ids.length > 0) {
    const d = deriveInvoiceFundingFromLoads(invoice, nextLoads);
    return {
      fundingStatus: chosenStatus as Invoice['fundingStatus'],
      status: d.status,
      paidAmount: d.paidAmount,
      netFundedAmount: d.paidAmount,
      factorFundedDate: d.factorFundedDate,
      paidAt: d.paidAt,
      paymentMethod: d.paymentMethod,
      paymentReference: d.paymentReference,
    };
  }
  if (chosenStatus !== 'funded' && chosenStatus !== 'customer_paid') return { fundingStatus: chosenStatus as Invoice['fundingStatus'] };
  const amount = Number(invoice.amount) || 0;
  const fee = Number(invoice.factoringFee) || 0;
  const net = Math.round((amount - fee + Number.EPSILON) * 100) / 100;
  const date = formatLocalDate(today);
  return {
    fundingStatus: chosenStatus as Invoice['fundingStatus'],
    status: 'paid',
    paidAmount: net,
    netFundedAmount: net,
    factorFundedDate: date,
    paidAt: date,
    paymentMethod: 'factoring',
  };
}

/**
 * Ask for the day the factor paid (or the customer paid). Today is filled in.
 * Returns YYYY-MM-DD, or null when cancelled or not a real past date.
 */
export function askFundingDate(
  question = 'Date the factor paid (YYYY-MM-DD):',
  now: Date = new Date(),
  ask: (q: string, d: string) => string | null = (q, d) => window.prompt(q, d),
  warn: (m: string) => void = m => window.alert(m)
): string | null {
  const today = formatLocalDate(now);
  const raw = ask(question, today);
  if (raw == null) return null;
  const v = raw.trim();
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(v);
  const d = m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])) : null;
  if (!m || !d || d.getMonth() !== Number(m[2]) - 1 || d.getDate() !== Number(m[3])) {
    warn('Enter the date as YYYY-MM-DD, for example 2026-03-05.');
    return null;
  }
  if (v > today) {
    warn('The funding date cannot be in the future.');
    return null;
  }
  return v;
}
