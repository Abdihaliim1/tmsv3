/**
 * Tenant & Authentication Types
 * 
 * Multi-tenant system types for organization and user management.
 */

// ============================================================================
// Tenant Types
// ============================================================================

export interface Tenant {
  id: string;
  name: string;
  status: 'active' | 'inactive' | 'suspended';
  createdAt?: string;
  updatedAt?: string;
  tenantSlug?: string;
  subdomain?: string;
}

// ============================================================================
// User Types
// ============================================================================

export type UserRole = 'admin' | 'dispatcher' | 'driver' | 'accountant' | 'viewer';

export interface UserMembership {
  tenantId: string;
  tenantName: string;
  role: UserRole;
  active: boolean;
  joinedAt?: string;
}

export interface UserProfile {
  uid: string;
  email: string | null;
  displayName: string | null;
  defaultTenantId?: string;
  isPlatformAdmin?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

// ============================================================================
// Company Profile Types
// ============================================================================

export interface CompanyProfile {
  tenantId: string;
  companyName: string;
  legalName?: string;
  tagline?: string;
  address1: string;
  address2?: string;
  city: string;
  state: string;
  zip: string;
  country?: string;
  phone?: string;
  email?: string;
  website?: string;
  mcNumber?: string;
  dotNumber?: string;
  ein?: string;
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  invoicePrefix?: string;
  settlementPrefix?: string;
  factoringFeePercent?: number;
  /** We factor every load: estimate the fee on loads not factored yet (default true). */
  factorAllLoads?: boolean;
  /** Dispatchers can see driver settlements (driver pay). On unless set to false. */
  dispatchersSeeDriverPay?: boolean;
  /** Default for new drivers: the driver gets the TONU fee (true unless set to false). */
  tonuToDriverDefault?: boolean;
  /** Months closed for money changes, keyed YYYY-MM. */
  closedMonths?: Record<string, { closedAt: string; closedBy: string; note?: string }>;
  iftaRates?: import('../services/iftaRates').IFTARateTable;
  /** One IFTA rate table per quarter, keyed like "2026-Q4". */
  iftaRateTables?: Record<string, import('../services/iftaRates').IFTARateTable>;
  defaultFooterText?: string;
  updatedAt: string;
  createdAt?: string;
  isSetupComplete?: boolean;
}
