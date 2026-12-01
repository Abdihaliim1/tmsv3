/**
 * Load Types
 * 
 * All types related to loads/shipments.
 */

import { TmsDocument } from './shared';

// ============================================================================
// Load Status
// ============================================================================

// TruckingOffice 7-Step Workflow:
// 1. Available/Planned -> 2. Dispatched -> 3. In Transit -> 4. Delivered
// -> 5. Delivered w/BOL -> 6. Invoiced -> 7. Paid
// Additional: Completed (legacy), Cancelled, TONU
export enum LoadStatus {
  Available = 'available',          // Step 1: Ready to dispatch
  Dispatched = 'dispatched',        // Step 2: Assigned to driver/trip
  InTransit = 'in_transit',         // Step 3: Driver en route (from ELD)
  Delivered = 'delivered',          // Step 4: Load delivered (from ELD)
  DeliveredWithBOL = 'delivered_with_bol', // Step 5: BOL documents attached
  Invoiced = 'invoiced',            // Step 6: Invoice created
  Paid = 'paid',                    // Step 7: Payment received
  Completed = 'completed',          // Legacy: General completion
  Cancelled = 'cancelled',          // Load cancelled
  TONU = 'tonu'                     // Truck Ordered Not Used
}

/** Per-load factoring lifecycle (independent of customer invoice.status). */
export type LoadFactoringStatus =
  | 'not_submitted'
  | 'awaiting_paperwork'
  | 'submitted'
  | 'approved'
  | 'funded'
  | 'held'
  | 'rejected'
  | 'repurchased';

// ============================================================================
// Load Interface
// ============================================================================

export interface Load {
  id: string;
  loadNumber: string;
  status: LoadStatus;
  customerName?: string;
  
  // Driver Assignment
  driverId?: string;
  userId?: string;
  driverName?: string;
  
  // Team Driver Support
  isTeamLoad?: boolean;
  driver2Id?: string;
  driver2Name?: string;
  driver2PayType?: 'percentage' | 'per_mile' | 'flat_rate';
  driver2PayRate?: number;
  driver2Earnings?: number;
  totalDriverPay?: number;
  
  // Route Information
  originCity: string;
  originState: string;
  destCity: string;
  destState: string;
  
  // Financial
  rate: number;
  ratePerMile?: number;
  miles: number;
  /**
   * Per-state loaded miles for IFTA/IRP.
   * When empty, reports allocate miles from origin/dest (50/50).
   */
  stateMiles?: Array<{ state: string; miles: number }>;
  importedAsDelivered?: boolean;
  
  // Dates
  pickupDate: string;
  deliveryDate: string;
  
  // Document Numbers
  bolNumber?: string;
  poNumber?: string;
  podNumber?: string;
  
  // Documents
  documents?: TmsDocument[];
  /** Convenience URL when Rate Con is attached (also mirrored in documents) */
  rateConUrl?: string;
  rateConfirmationUrl?: string;
  
  // Equipment
  truckId?: string;
  truckNumber?: string;
  trailerId?: string;
  trailerNumber?: string;
  
  // Invoice Linking
  invoiceId?: string;
  invoiceNumber?: string;
  invoicedAt?: string;
  
  // Settlement Linking (driver + dispatcher are independent)
  settlementId?: string;
  settlementNumber?: string;
  settledAt?: string;
  dispatcherSettlementId?: string;
  dispatcherSettlementNumber?: string;

  // Trip Linking
  tripId?: string;
  tripNumber?: string;
  /** Source planned-load document ID (set on dispatch for cascade cleanup). */
  plannedLoadId?: string;

  // Metadata
  createdAt?: string;
  createdBy?: string;
  updatedAt?: string;
  
  // Status History
  statusHistory?: Array<{
    status: LoadStatus;
    timestamp: string;
    changedBy: string;           // Name of the person who made the change
    changedByRole: 'admin' | 'dispatcher' | 'driver' | 'viewer' | 'system';  // Role/account type
    changedByUserId?: string;    // User ID from auth (for audit trail)
    note?: string;
  }>;
  
  // Adjustment Log
  adjustmentLog?: Array<{
    id: string;
    timestamp: string;
    changedBy: string;
    field: string;
    oldValue: unknown;
    newValue: unknown;
    reason?: string;
  }>;
  
  // Lock Status
  isLocked?: boolean;
  lockedAt?: string;
  
  // Broker Information
  brokerId?: string;
  brokerName?: string;
  brokerReference?: string;

  // Customer Information (unified customer database)
  customerId?: string;
  
  // Dispatcher Information
  dispatcherId?: string;
  dispatcherName?: string;
  dispatcherCommissionType?: 'percentage' | 'flat_fee' | 'per_mile';
  dispatcherCommissionRate?: number;
  dispatcherCommissionAmount?: number;
  /** Overrides employee commissionBase when set */
  dispatcherCommissionBase?: 'gross' | 'linehaul';
  isExternalDispatch?: boolean;
  
  // Factoring Information
  isFactored?: boolean;
  factoringCompanyId?: string;
  factoringCompanyName?: string;
  factoringFeePercent?: number;
  /** Allocated per-load fee only — never the full invoice fee */
  factoringFee?: number;
  factoredAmount?: number;
  factoredDate?: string;
  /**
   * Per-load factoring lifecycle. Never derive solely from invoice.status —
   * sibling loads on one invoice can be funded / held independently.
   */
  factoringStatus?: LoadFactoringStatus;
  expectedNet?: number;
  actualReceived?: number;
  fundedAt?: string;
  factoringPaymentReference?: string;
  factoringInvoiceId?: string;
  
  // Payment Information
  paymentReceived?: boolean;
  paymentReceivedDate?: string;
  paymentAmount?: number;
  
  // Dispatcher Payment
  dispatcherPaid?: boolean;
  dispatcherPaidDate?: string;
  
  // Accessorials - Detention
  hasDetention?: boolean;
  detentionHours?: number;
  detentionRate?: number;
  detentionAmount?: number;
  detentionLocation?: string;
  driverDetentionPay?: number;
  totalAccessorials?: number;
  
  // Accessorials - Layover
  hasLayover?: boolean;
  layoverDays?: number;
  layoverRate?: number;
  layoverAmount?: number;
  driverLayoverPay?: number;
  
  // Accessorials - Lumper
  hasLumper?: boolean;
  lumperFee?: number;
  lumperAmount?: number;
  lumperPaidBy?: 'driver' | 'company' | 'broker';
  
  // Accessorials - FSC
  hasFSC?: boolean;
  fscType?: 'percentage' | 'per_mile' | 'flat';
  fscRate?: number;
  fscAmount?: number;
  
  // Other Accessorials
  otherAccessorials?: number;
  
  // TONU
  hasTONU?: boolean;
  tonuFee?: number;
  
  // Financial Totals
  grandTotal?: number;
  driverBasePay?: number;
  driverTotalGross?: number;
  
  // Additional
  notes?: string;
  changedBy?: string;
}

export interface NewLoadInput extends Omit<Load, 'id' | 'loadNumber' | 'createdAt' | 'updatedAt' | 'statusHistory'> {
  loadNumber?: string;
  importedAsDelivered?: boolean;
}

// ============================================================================
// Status Change Info - Required when changing load status
// ============================================================================

export interface StatusChangeInfo {
  changedByName: string;  // Name of the person making the change (required)
  changedByRole: 'admin' | 'dispatcher' | 'driver' | 'viewer';  // Role/account type
  note?: string;  // Optional note about the status change
}

// ============================================================================
// Adjustment Types
// ============================================================================

export interface Adjustment {
  id: string;
  tenantId?: string;
  loadId: string;
  patch: Record<string, unknown>;
  reason: string;
  status: 'pending' | 'approved' | 'rejected' | 'applied';
  createdBy: string;
  createdAt: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectedBy?: string;
  rejectedAt?: string;
  rejectionReason?: string;
  appliedAt?: string;
  requireApproval: boolean;
}
