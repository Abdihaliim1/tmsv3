/**
 * Settlement Types
 * 
 * Driver and dispatcher settlement/payroll types.
 */

import { PaymentType } from './shared';

// ============================================================================
// Settlement Interface
// ============================================================================

export interface Settlement {
  id: string;
  settlementNumber?: string;
  type: 'driver' | 'dispatcher';
  driverId?: string;
  driverName?: string;
  dispatcherId?: string;
  payeeId?: string;
  payeeName?: string;
  userId?: string;
  payType?: PaymentType;
  periodStart?: string;
  periodEnd?: string;
  period?: string | { start: string; end: string; display: string };
  weekNumber?: number;
  date?: string;
  totalMiles?: number;
  
  // Loads
  loadId?: string;
  loadIds?: string[];
  /** Immutable per-load snapshot used by PDF/detail (do not recalculate from live loads). */
  loads?: Array<{
    loadId: string;
    loadNumber?: string;
    deliveryDate?: string;
    pickupDate?: string;
    originCity?: string;
    originState?: string;
    destCity?: string;
    destState?: string;
    companyGross?: number;
    miles?: number;
    basePay?: number;
    detention?: number;
    layover?: number;
    tonu?: number;
    dispatchFee?: number;
    /** Immutable dispatcher commission metadata at settlement time */
    commissionType?: 'percentage' | 'flat_fee' | 'per_mile';
    commissionRate?: number;
    commissionBase?: 'gross' | 'linehaul';
  }>;
  /** Pay rate captured at generation time (per-mile $, percent as stored, or flat). */
  payRateSnapshot?: number;
  
  // Expenses
  expenseIds?: string[];
  
  // Financial
  grossPay: number;
  lumperReimbursement?: number;
  taxType?: 'w2' | '1099';
  taxes?: {
    federal: number; state: number; socialSecurity: number; medicare: number; total: number;
  };
  recoveredExpenses?: Array<{ expenseId: string; date?: string; description: string; amount: number }>;
  manualEntries?: {
    insurance: number; fuel: number; dispatch: number; cashAdvance: number;
    other: number; tonu: number; layover: number; detention: number;
  };
  totalDeductions?: number;
  netPay?: number;
  /** O/O unpaid balance carried out when net was below 0. */
  carryForwardAmount?: number;
  /** Earlier settlements whose open carried balance this settlement consumed. */
  carriedFromSettlementIds?: string[];
  
  otherEarnings?: Array<{
    type: string;
    description?: string;
    amount: number;
  }>;
  
  deductions?: {
    insurance?: number;
    ifta?: number;
    cashAdvance?: number;
    fuel?: number;
    /** Stored separately from `other` so detail views can show Dispatch vs Others. */
    dispatch?: number;
    /** Owner driver: per-load dispatcher commission taken from pay. */
    ownerDispatchFee?: number;
    carryForward?: number;
    trailer?: number;
    repairs?: number;
    parking?: number;
    form2290?: number;
    eld?: number;
    toll?: number;
    irp?: number;
    ucr?: number;
    escrow?: number;
    occupationalAccident?: number;
    /**
     * @deprecated Accessorials are earnings (otherEarnings), not deductions.
     * Kept only for reading legacy settlements.
     */
    tonu?: number;
    layover?: number;
    detention?: number;
    other?: number;
  };
  
  paymentMethod?: string;
  checkNumber?: string;
  notes?: string;
  status?: 'draft' | 'pending' | 'processed' | 'paid' | 'void';
  paidAt?: string;
  createdAt?: string;
  updatedAt?: string;
}
