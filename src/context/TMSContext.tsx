import React, { createContext, useContext, useState, ReactNode, useMemo, useEffect, useCallback } from 'react';
import { Load, LoadStatus, NewLoadInput, KPIMetrics, Employee, NewEmployeeInput, Driver, NewDriverInput, Invoice, Payment, Settlement, Truck, NewTruckInput, Expense, NewExpenseInput, FactoringCompany, NewFactoringCompanyInput, FactoringTransaction, NewFactoringTransactionInput, Dispatcher, NewDispatcherInput, Trailer, NewTrailerInput, Broker, NewBrokerInput, CustomerEntity, NewCustomerInput, StatusChangeInfo, PlannedLoad, NewPlannedLoadInput, Trip, NewTripInput, PlannedLoadStatus, TripStatus, Task } from '../types';
import { generateMockKPIs } from '../services/mockData';
import { calculateCompanyRevenue } from '../services/utils';
// Tenant ID comes from TenantContext
import { autoSeedBrokers } from '../services/brokerSeed';
import { autoSeedCustomers } from '../services/customerSeed';
import { autoSeedFactoringCompanies } from '../services/factoringCompanySeed';
import { generateSearchKey, generatePrefixes } from '../services/brokerUtils';
import { generateUniqueInvoiceNumber } from '../services/invoiceService';
import { generateUniqueLoadNumber } from '../services/counterService';
import { generateRecordId, generateShortId, generateStopId } from '../utils/idGenerator';
import { triggerLoadCreated, triggerLoadStatusChanged, triggerLoadDelivered, triggerInvoiceCreated } from '../services/workflow/workflowEngine';
import {
  updateTask,
  deleteTask,
  reconcileTasks,
  normalizeTenantId,
  hydrateTasksFromBackend,
} from '../services/workflow/taskService';
import { useAuth, User } from './AuthContext';
import { auditCreate, auditUpdate, auditStatusChange, auditAdjustment } from '../data/audit';
import { validatePostDeliveryUpdates, isLoadLocked } from '../services/loadLocking';
import { canDispatchLoad, canInvoiceLoad } from '../services/documentService';
import { tonuBillingMessage, canTransitionLoadStatus } from '../services/loadLifecycle';
import {
  addPaymentToInvoice,
  allocatePaymentAcrossLoads,
} from '../services/paymentService';
// Logging and error handling
import { logger } from '../services/logger';
import { errorHandler, ErrorSeverity } from '../services/errorHandler';
// Security - sanitization
import { sanitizeText } from '../security/sanitize';
// Firestore persistence
import {
  commitSettlementTransaction,
  commitInvoiceTransaction,
  loadLoads, loadInvoices, loadSettlements, loadEmployees, loadTrucks, loadTrailers,
  loadExpenses, loadFactoringCompanies, loadFactoringTransactions, loadBrokers, loadCustomers, loadPlannedLoads, loadTrips,
  saveLoad, saveInvoice, saveSettlement, saveEmployee, saveTruck, saveTrailer,
  saveExpense, clearExpenseFields, saveFactoringCompany, saveFactoringTransaction, saveBroker, saveCustomer, savePlannedLoad, saveTrip,
  deleteLoadWithUnlink, deleteLoad as firestoreDeleteLoad, deleteInvoice as firestoreDeleteInvoice,
  deleteEmployee as firestoreDeleteEmployee,
  commitParentWithLinkedLoads, deleteSettlementWithUnlink, deleteInvoiceWithUnlink,
  clearLoadInvoiceLinks,
  deleteTruck as firestoreDeleteTruck, deleteTrailer as firestoreDeleteTrailer,
  deleteExpense as firestoreDeleteExpense, deleteFactoringCompany as firestoreDeleteFactoringCompany,
  deleteFactoringTransaction as firestoreDeleteFactoringTransaction,
  deleteBroker as firestoreDeleteBroker, deleteCustomer as firestoreDeleteCustomer,
  deletePlannedLoad as firestoreDeletePlannedLoad, deleteTrip as firestoreDeleteTrip,
  getPlannedLoad, getLoadById, updateDocument as firestoreUpdateDocument, updateDocumentWithVersion, batchPatchLoads,
  loadEmployeesForUser, loadSettlementsForUser,
  batchSave
} from '../services/firestoreService';
import { importExpenseOnce } from '../services/importExpenseOnce';
import { buildDueInsuranceExpenses } from '../services/insuranceRecurrence';
import { buildInvoiceSyncFromFactoringTx } from '../services/factoringFunding';
import { buildAddLoadsPlan, assertSettlementMutable, canMarkSettlementPaid, nextFreeSettlementNumber } from '../services/settlementRulesT2';
import { assertCurrentVersion, customerDeleteBlockReason, isDuplicateCustomer, CUSTOMER_DUPLICATE_MESSAGE, personDeleteBlockReason, sanitizeDriverSsn, truckDeleteBlockReason, validateLoadRate, validateNonNegative, validateTruckNumber, canMutateInvoice, recoveredExpenseIds, brokerDeleteBlockReason, trailerDeleteBlockReason, deleteThenUpdate } from '../services/dataSafety';
import { validateInvoiceAmount, validateTripMiles } from '../services/part2T3d';
import { grandTotalForNewLoad, grandTotalPatchForUpdate } from '../services/loadTotals';
import {
  withDispatcherCommission,
  computeStoredDriverPayFields,
  isTonuLoad,
  calculateLoadGrandTotal,
  dispatcherCommissionForUpdate,
  driverPayForUpdate,
  getDispatcherAssignmentFields,
  getInvoiceFeeAllocations,
  calculateInvoiceTotal,
  getLoadRevenue,
  resolveDefaultFactoringPercent,
  roundFactoringFee,
} from '../services/businessLogic';
import { buildInvoiceLinkedLoadPatch } from '../services/invoiceLoadPatch';
import { inferInvoiceFactoring } from '../services/invoiceFactoring';
import { canImportAsDelivered, importedDeliveredHistory } from '../services/importDelivered';
import { canWriteBrokers, canWriteFactoringCompanies } from '../services/seedPermissions';
import { appendEmployeeHistory } from '../services/employeeHistory';
import { AccessError, grantCompanyAccess } from '../services/userRoleSync';
import type { UserRole } from '../types/tenant';
import { claimUniqueKey, releaseUniqueKey } from '../services/uniqueKeyService';
import { allocateStateMiles, stateMilesForUpdate } from '../services/stateMiles';
import { assertDeliveryOnOrAfterPickup, defaultExpenseDate, formatLocalDate } from '../utils/dateOnly';
import { filterLoadsBySearch } from '../services/loadSearch';
import { notifications, saveFailMessage } from '../services/notifications';
import { closedMonthMessage, isMonthClosed, loadMonthKey, monthKeyOf, settlementMonthKey, loadUpdateIsLocked, loadStatusChangeIsLocked, expenseUpdateIsLocked } from '../services/monthClose';
import { useOptionalCompany } from './CompanyContext';
import { buildLoadFeesFromPlanned } from '../services/plannedFeeConversion';
import { assertEmptyMoveDate, buildNewTripForSave, persistNewTripWithRollback } from '../services/tripEmptyMove';
import {
  createPlannedLoadPersisted,
  deletePlannedLoadPersisted,
  updatePlannedLoadPersisted,
} from '../services/plannedLoadPersistence';
import {
  findPlanForStatus,
  resolveLinkedPlannedLoads,
  resolvePlannedLoadsForTripCascade,
} from '../services/plannedLoadLifecycle';

/** In-flight guards against double-click / concurrent creates (client-side). */
const inFlightInvoiceKeys = new Set<string>();
const inFlightPlannedDispatchIds = new Set<string>();
const inFlightLoadNumbers = new Set<string>();

function nextLoadVersion(previous?: string): string {
  const priorMillis = Date.parse(previous || '');
  // Two rapid edits must not share a version, even in the same millisecond.
  return new Date(Math.max(Date.now(), (priorMillis || 0) + 1)).toISOString();
}

/** Only write explicitly edited or recalculated fields. A status change must not replay cached money or documents. */
function changedLoadFields(before: Load, after: Load, edited: Partial<Load> = {}) {
  const changed = Object.entries(after).filter(([key, value]) =>
    Object.hasOwn(edited, key) || before[key as keyof Load] !== value
  );
  return { ...Object.fromEntries(changed), id: before.id, updatedAt: after.updatedAt };
}

function withAllocatedStateMiles<T extends Partial<Load>>(load: T): T {
  const segments = allocateStateMiles({
    originState: load.originState,
    destState: load.destState,
    miles: typeof load.miles === 'number' ? load.miles : Number(load.miles) || 0,
    existing: load.stateMiles,
  });
  if (segments.length === 0) return load;
  return { ...load, stateMiles: segments };
}

interface TMSContextType {
  loads: Load[];
  employees: Employee[]; // New: unified employees
  drivers: Driver[]; // Legacy: filtered employees where type is driver/owner_operator
  invoices: Invoice[];
  invoiceFeesByLoad?: ReadonlyMap<string, number>;
  settlements: Settlement[];
  trucks: Truck[];
  trailers: Trailer[];
  expenses: Expense[];
  factoringCompanies: FactoringCompany[];
  factoringTransactions: FactoringTransaction[];
  brokers: Broker[];
  customers: CustomerEntity[]; // Unified customer database (brokers, shippers, consignees)
  dispatchers: Employee[]; // Computed: filtered employees where employeeType is dispatcher
  plannedLoads: PlannedLoad[]; // Planned loads before dispatch
  trips: Trip[]; // Dispatched trips
  tasks: Task[]; // Workflow tasks
  kpis: KPIMetrics;
  addLoad: (load: NewLoadInput) => Promise<void>;
  updateLoad: (id: string, load: Partial<Load>, reason?: string) => Promise<void>;
  /** Re-read one load from the database (after a document upload) without a page reload. */
  refreshLoad?: (id: string) => Promise<void>;
  updateLoadStatus: (id: string, newStatus: LoadStatus, statusChangeInfo: StatusChangeInfo) => Promise<void>;
  deleteLoad: (id: string, force?: boolean) => Promise<void>;
  addEmployee: (employee: NewEmployeeInput) => Promise<void>;
  updateEmployee: (id: string, employee: Partial<Employee>) => void;
  deleteEmployee: (id: string) => void;
  addDriver: (driver: NewDriverInput) => void; // Legacy: creates employee with type=driver
  updateDriver: (id: string, driver: Partial<Driver>) => void; // Legacy
  deleteDriver: (id: string) => void; // Legacy
  addTruck: (truck: NewTruckInput) => Promise<string>; // Returns truck ID
  updateTruck: (id: string, truck: Partial<Truck>) => void;
  deleteTruck: (id: string) => void;
  addTrailer: (trailer: NewTrailerInput) => string; // Returns trailer ID
  updateTrailer: (id: string, trailer: Partial<Trailer>) => void;
  deleteTrailer: (id: string) => void;
  addInvoice: (invoice: Omit<Invoice, 'id'>) => Promise<Invoice>;
  /** Atomically mark multiple factored loads funded (Mark All Funded). */
  markLoadsFunded: (
    items: Array<{ loadId: string; patch: Partial<Load> }>
  ) => Promise<{ fundedIds: string[]; failed: Array<{ loadId: string; error: string }> }>;
  updateInvoice: (id: string, invoice: Partial<Invoice>) => Promise<boolean>;
  deleteInvoice: (id: string, force?: boolean) => void;
  recordInvoicePayment: (
    invoiceId: string,
    payment: Omit<Payment, 'id' | 'invoiceId' | 'createdAt'>
  ) => Promise<Invoice>;
  addSettlement: (
    settlement: Omit<Settlement, 'id'>,
    options?: { linkLoadIds?: string[]; linkAs?: 'driver' | 'dispatcher'; recoveredExpenseIds?: string[] }
  ) => Promise<string>;
  updateSettlement: (id: string, settlement: Partial<Settlement>) => void;
  markSettlementPaid: (id: string) => void;
  addLoadsToSettlement: (settlementId: string, loadIds: string[]) => Promise<void>;
  deleteSettlement: (id: string, force?: boolean) => void;
  addExpense: (expense: NewExpenseInput) => Promise<void>;
  updateExpense: (id: string, expense: Partial<Expense> & {
    driverId?: string | null;
    driverName?: string | null;
    truckId?: string | null;
    truckNumber?: string | null;
  }) => Promise<void>;
  deleteExpense: (id: string) => Promise<void>;
  addFactoringCompany: (company: NewFactoringCompanyInput) => void;
  updateFactoringCompany: (id: string, company: Partial<FactoringCompany>) => void;
  deleteFactoringCompany: (id: string) => void;
  addFactoringTransaction: (tx: NewFactoringTransactionInput) => Promise<string>;
  updateFactoringTransaction: (id: string, tx: Partial<FactoringTransaction>) => Promise<void>;
  deleteFactoringTransaction: (id: string) => void;
  addBroker: (broker: NewBrokerInput) => Promise<void>;
  updateBroker: (id: string, broker: Partial<Broker>) => void;
  deleteBroker: (id: string) => void;
  addCustomer: (customer: NewCustomerInput) => void;
  updateCustomer: (id: string, customer: Partial<CustomerEntity>) => void;
  deleteCustomer: (id: string) => void;
  addDispatcher: (dispatcher: NewDispatcherInput) => void;
  updateDispatcher: (id: string, dispatcher: Partial<Dispatcher>) => void;
  deleteDispatcher: (id: string) => void;
  // Planned Load management
  addPlannedLoad: (plannedLoad: NewPlannedLoadInput) => Promise<string>;
  updatePlannedLoad: (id: string, plannedLoad: Partial<PlannedLoad>) => Promise<void>;
  deletePlannedLoad: (id: string) => Promise<void>;
  // Trip management
  addTrip: (trip: NewTripInput) => string;
  updateTrip: (id: string, trip: Partial<Trip>) => void;
  deleteTrip: (id: string) => void;
  dispatchPlannedLoadsToTrip: (plannedLoadIds: string[], tripData: NewTripInput, existingTripId?: string) => Promise<string>;
  linkLoadToTrip: (loadId: string, tripId: string | null) => void; // Link/unlink load to trip
  // Task management
  updateTaskStatus: (taskId: string, status: Task['status']) => void;
  completeTask: (taskId: string) => void;
  deleteTaskById: (taskId: string) => void;
  searchTerm: string;
  setSearchTerm: (term: string) => void;
  // Cross-page navigation state for dispatching loads
  pendingDispatchLoadIds: string[];
  setPendingDispatchLoadIds: (loadIds: string[]) => void;
  clearPendingDispatchLoadIds: () => void;
}

class CollectionReadError extends Error {}

async function loadOrReport<T>(promise: Promise<T[]>, name: string): Promise<T[]> {
  try {
    return await promise;
  } catch {
    // Only display the known collection name, never raw database errors.
    throw new CollectionReadError(`Could not load ${name}.`);
  }
}

const TMSContext = createContext<TMSContextType | undefined>(undefined);

interface TMSProviderProps {
  children: ReactNode;
  tenantId: string | null;
}

/** A payment date as YYYY-MM-DD: a date-only value as it is, a timestamp in local time. */
function paidDateOnly(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : formatLocalDate(new Date(value));
}

export const TMSProvider: React.FC<TMSProviderProps> = ({ children, tenantId }) => {
  // Split empty-tenant vs loaded provider so hooks are never called conditionally
  if (!tenantId) {
    return (
      <TMSContext.Provider value={{
        loads: [],
        employees: [],
        drivers: [],
        invoices: [],
        settlements: [],
        trucks: [],
        trailers: [],
        expenses: [],
        factoringCompanies: [],
        factoringTransactions: [],
        brokers: [],
        customers: [],
        dispatchers: [],
        plannedLoads: [],
        trips: [],
        tasks: [],
        kpis: {
          revenue: 0,
          profit: 0,
          activeLoads: 0,
          activeDrivers: 0,
        },
        addLoad: async () => { },
        updateLoad: async () => { },
        updateLoadStatus: async () => { },
        deleteLoad: async () => { },
        addEmployee: async () => { },
        updateEmployee: () => { },
        deleteEmployee: () => { },
        addDriver: () => { },
        updateDriver: () => { },
        deleteDriver: () => { },
        addTruck: async () => '',
        updateTruck: () => { },
        deleteTruck: () => { },
        addTrailer: () => '',
        updateTrailer: () => { },
        deleteTrailer: () => { },
        addInvoice: async () => {
          throw new Error('TMS not ready');
        },
        markLoadsFunded: async () => ({ fundedIds: [], failed: [] }),
        updateInvoice: async () => false,
        deleteInvoice: () => { },
        recordInvoicePayment: async () => {
          throw new Error('TMS not ready');
        },
        addSettlement: async () => '',
        updateSettlement: () => { },
        markSettlementPaid: () => { },
        addLoadsToSettlement: async () => { },
        deleteSettlement: () => { },
        addExpense: async () => { },
        updateExpense: async () => { },
        deleteExpense: async () => { },
        addFactoringCompany: () => { },
        updateFactoringCompany: () => { },
        deleteFactoringCompany: () => { },
        addFactoringTransaction: async () => '',
        updateFactoringTransaction: async () => { },
        deleteFactoringTransaction: () => { },
        addBroker: async () => { },
        updateBroker: () => { },
        deleteBroker: () => { },
        addCustomer: () => { },
        updateCustomer: () => { },
        deleteCustomer: () => { },
        addDispatcher: () => { },
        updateDispatcher: () => { },
        deleteDispatcher: () => { },
        addPlannedLoad: async () => '',
        updatePlannedLoad: async () => { },
        deletePlannedLoad: async () => { },
        addTrip: () => '',
        updateTrip: () => { },
        deleteTrip: () => { },
        dispatchPlannedLoadsToTrip: async () => '',
        linkLoadToTrip: () => { },
        updateTaskStatus: () => { },
        completeTask: () => { },
        deleteTaskById: () => { },
        searchTerm: '',
        setSearchTerm: () => { },
        pendingDispatchLoadIds: [],
        setPendingDispatchLoadIds: () => { },
        clearPendingDispatchLoadIds: () => { },
      }}>
        {children}
      </TMSContext.Provider>
    );
  }

  return (
    <TMSProviderInner key={tenantId} tenantId={tenantId}>
      {children}
    </TMSProviderInner>
  );
};

const TMSProviderInner: React.FC<{ children: ReactNode; tenantId: string }> = ({ children, tenantId }) => {
  const companyProfile = useOptionalCompany()?.companyProfile;
  // Get current user from Firebase Auth for tracking changes
  const { user: authUser, logout } = useAuth();

  // Initialize state with empty arrays (will be loaded from Firestore)
  const [loads, setLoads] = useState<Load[]>([]);
  const loadsRef = React.useRef<Load[]>([]);
  loadsRef.current = loads;

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [invoices, setInvoices] = useState<Invoice[]>([]);
  // One message per refusal: shown here, and marked so page catches do not show it again.
  const guardClosedMonth = (key: string | null) => {
    if (!isMonthClosed(companyProfile, key)) return;
    const message = closedMonthMessage(key!);
    notifications.error(message);
    const error = new Error(message) as Error & { userNotified?: boolean };
    error.userNotified = true;
    throw error;
  };
  /** For functions that return nothing: true (and the message shown) when the month is closed. */
  const closedMonthBlocks = (key: string | null): boolean => {
    try { guardClosedMonth(key); return false; } catch { return true; }
  };
  const invoicesRef = React.useRef<Invoice[]>([]);
  invoicesRef.current = invoices;
  const [settlements, setSettlements] = useState<Settlement[]>([]);
  const [trucks, setTrucks] = useState<Truck[]>([]);
  const [trailers, setTrailers] = useState<Trailer[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [factoringCompanies, setFactoringCompanies] = useState<FactoringCompany[]>([]);
  const [factoringTransactions, setFactoringTransactions] = useState<FactoringTransaction[]>([]);
  const [brokers, setBrokers] = useState<Broker[]>([]);
  const [customers, setCustomers] = useState<CustomerEntity[]>([]);
  const [plannedLoads, setPlannedLoads] = useState<PlannedLoad[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [tasks, setTasks] = useState<Task[]>([]);
  const [isDataLoaded, setIsDataLoaded] = useState(false);
  const [readError, setReadError] = useState<string | null>(null);
  const [readAttempt, setReadAttempt] = useState(0);
  const [pendingDispatchLoadIds, setPendingDispatchLoadIds] = useState<string[]>([]);

  // Helper to clear pending dispatch load IDs
  const clearPendingDispatchLoadIds = useCallback(() => {
    setPendingDispatchLoadIds([]);
  }, []);

  // Load all data from Firestore when tenant changes
  useEffect(() => {
    if (!tenantId) return;

    let isMounted = true;

    const loadAllData = async () => {
      if (import.meta.env.DEV) {
        console.log(`[TMSContext] Loading data from Firestore for tenant: ${tenantId}`);
      }
      setIsDataLoaded(false);
      setReadError(null);

      try {
        // Load all collections in parallel
        const [
          loadsData,
          employeesData,
          invoicesData,
          settlementsData,
          trucksData,
          trailersData,
          expensesData,
          fcData,
          factoringTxData,
          brokersData,
          customersData,
          plannedLoadsData,
          tripsData
        ] = await Promise.all([
          loadOrReport(loadLoads(tenantId), 'loads'),
          loadOrReport(loadEmployeesForUser(tenantId, authUser?.role, authUser?.uid), 'employees'),
          loadOrReport(loadInvoices(tenantId), 'invoices'),
          loadOrReport(loadSettlementsForUser(tenantId, authUser?.role, authUser?.uid), 'settlements'),
          loadOrReport(loadTrucks(tenantId), 'trucks'),
          loadOrReport(loadTrailers(tenantId), 'trailers'),
          loadOrReport(loadExpenses(tenantId), 'expenses'),
          loadOrReport(loadFactoringCompanies(tenantId), 'factoring companies'),
          loadOrReport(loadFactoringTransactions(tenantId), 'factoring transactions'),
          loadOrReport(loadBrokers(tenantId), 'brokers'),
          loadOrReport(loadCustomers(tenantId), 'customers'),
          loadOrReport(loadPlannedLoads(tenantId), 'planned loads'),
          loadOrReport(loadTrips(tenantId), 'trips')
        ]);

        if (!isMounted) return;

        // Set all state
        const ownEmployee = employeesData.find(e => e.linkedUserId === authUser?.uid);
        const visibleLoads = (authUser?.role === 'driver' || authUser?.role === 'viewer')
          ? loadsData.filter(l => l.driverId && l.driverId === ownEmployee?.id)
          : loadsData;
        setLoads(visibleLoads);
        const legacySsn = employeesData.filter(e => !!e.ssn);
        if (legacySsn.length) {
          const cleaned = employeesData.map(e => e.ssn ? sanitizeDriverSsn(e as Driver) : e);
          setEmployees(cleaned);
          legacySsn.forEach(e => {
            const safe = sanitizeDriverSsn(e as Driver);
            saveEmployee(tenantId, safe as Employee).catch(error => console.error('SSN cleanup failed', error));
          });
        } else {
          setEmployees(employeesData);
        }
        setInvoices(invoicesData);
        setSettlements(settlementsData);
        setTrucks(trucksData);
        setTrailers(trailersData);
        setExpenses(expensesData);
        setFactoringCompanies(fcData);
        setFactoringTransactions(factoringTxData);
        setBrokers(brokersData);
        setCustomers(customersData);
        setPlannedLoads(plannedLoadsData);
        setTrips(tripsData);
        setIsDataLoaded(true);

        // Auto-seed brokers if empty
        if (brokersData.length === 0) {
          try {
            const seededBrokers = autoSeedBrokers(tenantId);
            setBrokers(seededBrokers);
            // Save seeded brokers only for roles the rules allow
            if (canWriteBrokers(authUser?.role)) await batchSave(tenantId, 'brokers', seededBrokers);
          } catch (error) {
            console.warn('Could not auto-seed brokers:', error);
          }
        }

        // Auto-seed factoring companies if empty
        if (fcData.length === 0) {
          try {
            const seededFC = autoSeedFactoringCompanies(tenantId);
            setFactoringCompanies(seededFC);
            // Save seeded factoring companies only for roles the rules allow
            if (canWriteFactoringCompanies(authUser?.role)) await batchSave(tenantId, 'factoringCompanies', seededFC);
          } catch (error) {
            console.warn('Could not auto-seed factoring companies:', error);
          }
        }

        // Auto-seed customers (with broker data) if empty
        if (customersData.length === 0) {
          try {
            const seededCustomers = autoSeedCustomers(tenantId);
            setCustomers(seededCustomers);
            // Save seeded customers to Firestore
            await batchSave(tenantId, 'customers', seededCustomers);
            console.log(`✅ Auto-seeded ${seededCustomers.length} customers for tenant: ${tenantId}`);
          } catch (error) {
            console.warn('Could not auto-seed customers:', error);
          }
        }

        // Load shared tasks from Firestore (+ local cache), then reconcile
        try {
          await hydrateTasksFromBackend(normalizeTenantId(tenantId));
          const tasksData = reconcileTasks(normalizeTenantId(tenantId), {
            loads: loadsData,
            invoices: invoicesData,
          });
          setTasks(tasksData);
        } catch (error) {
          console.warn('Error loading tasks:', error);
        }

        if (import.meta.env.DEV) {
          console.log(`[TMSContext] Data loaded successfully for tenant: ${tenantId}`);
        }

      } catch (error) {
        if (!isMounted) return;
        setIsDataLoaded(false);
        setReadError(error instanceof CollectionReadError ? error.message : 'Could not load company data.');
      }
    };

    loadAllData();

    return () => {
      isMounted = false;
    };
  }, [tenantId, authUser?.uid, authUser?.role, readAttempt]);

  // Computed: Drivers (filtered employees)
  const drivers = useMemo(() => {
    return employees.filter(e => e.employeeType === 'driver' || e.employeeType === 'owner_operator') as Driver[];
  }, [employees]);

  // Computed: Dispatchers (filtered employees)
  const dispatchers = useMemo(() => {
    return employees.filter(e => e.employeeType === 'dispatcher');
  }, [employees]);

  // Note: Data is saved to Firestore immediately when changes are made (in each add/update function)
  // No need for auto-save hooks as we persist on each operation

  /** Refresh React task state from storage after reconcile against live entities. */
  const syncTasks = useCallback(
    (loadsSnapshot: Load[] = loads, invoicesSnapshot: Invoice[] = invoices) => {
      setTasks(
        reconcileTasks(normalizeTenantId(tenantId), {
          loads: loadsSnapshot,
          invoices: invoicesSnapshot,
        })
      );
    },
    [tenantId, loads, invoices]
  );

  // KPIs
  const kpis = useMemo(() => {
    const baseKPIs = generateMockKPIs();

    // Calculate real-time revenue based on driver type (Commission vs Full)
    let currentRevenue = 0;
    loads.forEach(load => {
      const driver = drivers.find(d => d.id === load.driverId);

      // Safely extract and convert rate to number
      let loadRate: number = 0;
      if (load.rate !== undefined && load.rate !== null) {
        loadRate = typeof load.rate === 'number' ? load.rate : parseFloat(String(load.rate)) || 0;
      } else if (load.grandTotal !== undefined && load.grandTotal !== null) {
        loadRate = typeof load.grandTotal === 'number' ? load.grandTotal : parseFloat(String(load.grandTotal)) || 0;
      }

      // Ensure loadRate is a valid number
      if (isNaN(loadRate) || loadRate < 0) {
        loadRate = 0;
      }

      const revenue = calculateCompanyRevenue(loadRate, driver);

      // Only add if revenue is a valid number
      if (typeof revenue === 'number' && !isNaN(revenue) && isFinite(revenue) && revenue >= 0) {
        currentRevenue += revenue;
      }
    });

    // Final safety check - ensure currentRevenue is always a valid number
    if (isNaN(currentRevenue) || !isFinite(currentRevenue) || currentRevenue < 0) {
      if (import.meta.env.DEV) {
        console.warn('[TMSContext] Invalid revenue calculated, resetting to 0. Loads:', loads.length, 'CurrentRevenue:', currentRevenue);
      }
      currentRevenue = 0;
    }

    const activeLoadCount = loads.filter(l =>
      [LoadStatus.Dispatched, LoadStatus.InTransit, LoadStatus.Available].includes(l.status)
    ).length;
    const activeDriverCount = drivers.filter(d => d.status === 'active').length;

    const completedLoadsCount = loads.filter(l =>
      [LoadStatus.Delivered, LoadStatus.Completed].includes(l.status)
    ).length;

    // Ensure all KPI values are valid numbers
    const finalRevenue = isNaN(currentRevenue) || !isFinite(currentRevenue) ? 0 : currentRevenue;
    const finalProfit = isNaN(finalRevenue * 0.15) || !isFinite(finalRevenue * 0.15) ? 0 : finalRevenue * 0.15;

    return {
      ...baseKPIs,
      revenue: finalRevenue,
      revenueChange: baseKPIs.revenueChange || 0, // Ensure revenueChange is always a number
      activeLoads: activeLoadCount,
      activeDrivers: activeDriverCount,
      completedLoads: completedLoadsCount,
      profit: finalProfit, // Mock 15% net margin for now
      profitChange: baseKPIs.profitChange || 0, // Ensure profitChange is always a number
      onTimeDelivery: 95 // Mock 95% on-time delivery
    };
  }, [loads, drivers]);

  // Helper function to sanitize user input for loads
  const sanitizeLoadInput = (input: Partial<Load>): Partial<Load> => {
    const sanitized = { ...input };
    // Sanitize text fields that might contain user input
    if (sanitized.customerName) sanitized.customerName = sanitizeText(sanitized.customerName);
    if (sanitized.brokerName) sanitized.brokerName = sanitizeText(sanitized.brokerName);
    if (sanitized.brokerReference) sanitized.brokerReference = sanitizeText(sanitized.brokerReference);
    if (sanitized.driverName) sanitized.driverName = sanitizeText(sanitized.driverName);
    if (sanitized.dispatcherName) sanitized.dispatcherName = sanitizeText(sanitized.dispatcherName);
    if (sanitized.originCity) sanitized.originCity = sanitizeText(sanitized.originCity);
    if (sanitized.destCity) sanitized.destCity = sanitizeText(sanitized.destCity);
    if (sanitized.notes) sanitized.notes = sanitizeText(sanitized.notes);
    return sanitized;
  };

  const isDuplicateLoadNumber = (loadNumber: string, excludeId?: string): boolean => {
    const normalized = loadNumber.trim().toLowerCase();
    if (!normalized) return false;
    return loads.some(
      l => l.id !== excludeId && (l.loadNumber || '').trim().toLowerCase() === normalized
    );
  };

  /** A load that just became TONU re-stores driver pay as the TONU fee, not linehaul pay. */
  const tonuStoredPayPatch = (oldLoad: Load, next: Load): Partial<Load> => {
    if (isTonuLoad(oldLoad) || !isTonuLoad(next) || !next.driverId) return {};
    if (!(Number(oldLoad.driverTotalGross) > 0 || Number(oldLoad.driverBasePay) > 0)) return {};
    const driver = drivers.find(d => d.id === next.driverId);
    return driver ? computeStoredDriverPayFields(next, driver) : {};
  };

  /** Owner rule: when a load becomes TONU it bills only the TONU fee plus detention and layover. */
  const tonuBillPatch = (oldLoad: Load, next: Load): Partial<Load> => {
    if (isTonuLoad(oldLoad) || !isTonuLoad(next)) return {};
    return { grandTotal: calculateLoadGrandTotal(next) };
  };

  /**
   * A new driver on a load brings their own truck and pay, unless the change
   * already set them (the Edit Load form does).
   */
  const driverChangePatch = (oldLoad: Load, updates: Partial<Load>): Partial<Load> => {
    if (!updates.driverId || updates.driverId === oldLoad.driverId) return {};
    const driver = drivers.find(d => d.id === updates.driverId);
    if (!driver) return {};
    const patch: Partial<Load> = {};
    if (updates.truckId === undefined) {
      const truckId = driver.truckId || driver.currentTruckId || '';
      const truck = truckId ? trucks.find(t => t.id === truckId) : undefined;
      if (truck) {
        patch.truckId = truck.id;
        patch.truckNumber = truck.truckNumber || truck.number;
      }
    }
    const hadStoredPay = Number(oldLoad.driverTotalGross) > 0 || Number(oldLoad.driverBasePay) > 0;
    if (hadStoredPay && updates.driverTotalGross === undefined && updates.driverBasePay === undefined) {
      Object.assign(patch, computeStoredDriverPayFields({ ...oldLoad, ...updates } as Load, driver));
    }
    return patch;
  };

  const addLoad = async (input: NewLoadInput) => {
    guardClosedMonth(monthKeyOf(input.deliveryDate || input.pickupDate));
    const rateCheck = validateLoadRate(input.rate, String(input.status));
    if (!rateCheck.ok) throw new Error(rateCheck.error);
    for (const [key, label] of [['miles', 'Miles'], ['detentionAmount', 'Detention'], ['lumperAmount', 'Lumper'], ['lumperFee', 'Lumper']] as const) {
      if (input[key] !== undefined) {
        const check = validateNonNegative(input[key], label);
        if (!check.ok) throw new Error(check.error);
      }
    }
    // Sanitize user input before saving
    const sanitizedInput = sanitizeLoadInput(input) as NewLoadInput;
    const dispatcher = sanitizedInput.dispatcherId
      ? employees.find(e => e.id === sanitizedInput.dispatcherId)
      : null;
    const withCommission = withDispatcherCommission(sanitizedInput, dispatcher);

    const dateOrderError = assertDeliveryOnOrAfterPickup(
      sanitizedInput.pickupDate,
      sanitizedInput.deliveryDate
    );
    if (dateOrderError) {
      throw new Error(dateOrderError);
    }

    // Lifecycle: create may only start in early operational statuses.
    // Delivered/Invoiced/Paid/Completed require docs + transitions after create.
    const allowedCreateStatuses = new Set<LoadStatus>([
      LoadStatus.Available,
      LoadStatus.Dispatched,
      LoadStatus.InTransit,
    ]);
    const requestedStatus = (sanitizedInput.status || LoadStatus.Available) as LoadStatus;
    const adminImportedDelivered = canImportAsDelivered(authUser?.role, requestedStatus, sanitizedInput.importedAsDelivered);
    if (!allowedCreateStatuses.has(requestedStatus) && !adminImportedDelivered) {
      throw new Error(
        `Cannot create a load as "${requestedStatus}". Start as Available, Dispatched, or In Transit, then advance through the lifecycle with Rate Con / POD.`
      );
    }
    if (
      (requestedStatus === LoadStatus.Dispatched || requestedStatus === LoadStatus.InTransit)
    ) {
      const dispatchCheck = canDispatchLoad({
        ...sanitizedInput,
        status: LoadStatus.Available,
      } as Load);
      if (!dispatchCheck.canDispatch) {
        throw new Error(dispatchCheck.reason || 'Cannot create load in Dispatched/In Transit without required documents/assignment.');
      }
    }

    const tid = tenantId || 'default';
    const loadNumber =
      (sanitizedInput.loadNumber && sanitizedInput.loadNumber.trim())
      || await generateUniqueLoadNumber(tid);
    const loadKey = loadNumber.trim().toLowerCase();
    if (isDuplicateLoadNumber(loadNumber) || inFlightLoadNumbers.has(loadKey)) {
      throw new Error(`Load number "${loadNumber}" already exists. Use a unique load number.`);
    }
    inFlightLoadNumbers.add(loadKey);

    const newLoadId = generateRecordId();
    try {
      await claimUniqueKey({
        tenantId: tid,
        kind: 'loadNumber',
        value: loadNumber,
        entityId: newLoadId,
      });
    } catch (err) {
      inFlightLoadNumbers.delete(loadKey);
      throw err;
    }

    const newLoad: Load = withAllocatedStateMiles({
      ...sanitizedInput,
      ...withCommission,
      grandTotal: grandTotalForNewLoad(sanitizedInput),
      id: newLoadId,
      status: requestedStatus,
      loadNumber,
      // Factored-at-create stays not_submitted until invoice/factor submission
      factoringStatus: sanitizedInput.isFactored
        ? (sanitizedInput.factoringStatus || 'not_submitted')
        : sanitizedInput.factoringStatus,
      factoredDate: sanitizedInput.isFactored ? undefined : sanitizedInput.factoredDate,
      createdAt: new Date().toISOString(),
      updatedAt: nextLoadVersion(),
      createdBy: authUser?.uid || 'system',
      userId: employees.find(e => e.id === sanitizedInput.driverId)?.linkedUserId,
      importedAsDelivered: adminImportedDelivered || undefined,
      statusHistory: adminImportedDelivered ? importedDeliveredHistory(new Date().toISOString(), authUser?.displayName || authUser?.email || 'system', authUser?.uid) : undefined,
    } as Load);

    // Optimistic Update - add to state immediately
    setLoads(prev => [newLoad, ...prev]);
    // Release in-flight claim after paint; keep briefly to absorb double-clicks
    setTimeout(() => inFlightLoadNumbers.delete(loadKey), 2000);

    try {
      // Save to Firestore
      await saveLoad(tenantId || 'default', newLoad);

      // Audit logging
      const actorUid = authUser?.uid || 'system';
      const actorRole = authUser?.role || 'viewer';
      await auditCreate(
        tenantId || 'default',
        actorUid,
        actorRole,
        'load',
        newLoadId,
        newLoad,
        `Created load ${newLoad.loadNumber}`
      );

      // Trigger workflow for load created
      const createdTasks = await triggerLoadCreated(tenantId || 'default', newLoad.id, {
        loadNumber: newLoad.loadNumber,
        driverId: newLoad.driverId,
        dispatcherId: newLoad.dispatcherId,
        status: newLoad.status,
        customerName: newLoad.customerName,
        brokerName: newLoad.brokerName,
        isFactored: newLoad.isFactored,
        createdBy: newLoad.createdBy,
      });
      if (createdTasks.length > 0) {
        syncTasks([newLoad, ...loads], invoices);
      }

      logger.info('[TMSContext] Load created successfully', {
        tenantId,
        loadId: newLoadId,
        loadNumber: newLoad.loadNumber,
      });

    } catch (error) {
      // Rollback optimistic update on error
      setLoads(prev => prev.filter(l => l.id !== newLoadId));

      errorHandler.handle(
        error,
        {
          operation: 'create load',
          tenantId: tenantId || 'default',
          userId: authUser?.uid,
          metadata: { loadNumber: newLoad.loadNumber },
        },
        { severity: ErrorSeverity.HIGH }
      );

      throw error; // Re-throw so caller knows it failed
    }

    // Do NOT auto-create invoices on load create. Invoices are created intentionally
    // from Invoices / AR after delivery + paperwork. Auto Paid/factored invoices
    // bypassed the lifecycle and corrupted factoring status.
  };

  const updateLoad = async (id: string, updates: Partial<Load>, reason?: string): Promise<void> => {
    const guardLoad = loads.find(l => l.id === id);
    // Billing, payment, funding, settlement links and documents stay allowed in a closed month.
    if (guardLoad && loadUpdateIsLocked(guardLoad, updates)) {
      try {
        guardClosedMonth(loadMonthKey(guardLoad));
        if (updates.deliveryDate || updates.pickupDate) guardClosedMonth(monthKeyOf(updates.deliveryDate || updates.pickupDate));
      } catch (error) { return Promise.reject(error); }
    }
    const oldLoad = loads.find(l => l.id === id);
    if (!oldLoad) return Promise.reject(new Error('Load not found'));
    const expectedVersion = Object.hasOwn(updates, 'updatedAt') ? updates.updatedAt : oldLoad.updatedAt;
    assertCurrentVersion(oldLoad.updatedAt ?? '', expectedVersion ?? '');
    // Owner rule: a load becomes TONU only with a TONU fee.
    if (updates.status === LoadStatus.TONU && oldLoad.status !== LoadStatus.TONU) {
      const fee = updates.tonuFee !== undefined ? updates.tonuFee : oldLoad.tonuFee;
      if (!(Number(fee) > 0)) return Promise.reject(new Error('Enter the TONU fee first'));
    }
    if (updates.rate !== undefined) {
      const rateCheck = validateLoadRate(updates.rate, String(updates.status || oldLoad.status));
      if (!rateCheck.ok) return Promise.reject(new Error(rateCheck.error));
    }
    for (const [key, label] of [['miles', 'Miles'], ['detentionAmount', 'Detention'], ['lumperAmount', 'Lumper'], ['lumperFee', 'Lumper']] as const) {
      if (updates[key] !== undefined) {
        const check = validateNonNegative(updates[key], label);
        if (!check.ok) return Promise.reject(new Error(check.error));
      }
    }

    // Sanitize user input in updates before processing
    const sanitizedUpdates = sanitizeLoadInput(updates);

    if (
      sanitizedUpdates.loadNumber &&
      sanitizedUpdates.loadNumber !== oldLoad.loadNumber &&
      isDuplicateLoadNumber(sanitizedUpdates.loadNumber, id)
    ) {
      return Promise.reject(
        new Error(`Load number "${sanitizedUpdates.loadNumber}" already exists. Use a unique load number.`)
      );
    }

    const mergedPickup = sanitizedUpdates.pickupDate ?? oldLoad.pickupDate;
    const mergedDelivery = sanitizedUpdates.deliveryDate ?? oldLoad.deliveryDate;
    const dateOrderError = assertDeliveryOnOrAfterPickup(mergedPickup, mergedDelivery);
    if (dateOrderError) {
      return Promise.reject(new Error(dateOrderError));
    }

    if (
      sanitizedUpdates.loadNumber &&
      sanitizedUpdates.loadNumber !== oldLoad.loadNumber
    ) {
      try {
        await claimUniqueKey({
          tenantId: tenantId || 'default',
          kind: 'loadNumber',
          value: sanitizedUpdates.loadNumber,
          entityId: id,
          previousValue: oldLoad.loadNumber,
        });
      } catch (err) {
        return Promise.reject(err);
      }
    }

    // Keep IFTA state miles in sync when route/miles change
    if (
      sanitizedUpdates.miles != null ||
      sanitizedUpdates.originState != null ||
      sanitizedUpdates.destState != null ||
      sanitizedUpdates.stateMiles != null
    ) {
      const mergedForMiles = { ...oldLoad, ...sanitizedUpdates };
      // An unchanged old split must follow new miles/route (IRP/IFTA).
      const segments = stateMilesForUpdate(oldLoad, sanitizedUpdates);
      Object.assign(sanitizedUpdates, {
        originState: mergedForMiles.originState,
        destState: mergedForMiles.destState,
        miles: mergedForMiles.miles,
        ...(segments.length > 0 ? { stateMiles: segments } : {}),
      });
    }

    // Document / assignment / legal lifecycle guards for status transitions
    if (sanitizedUpdates.status && sanitizedUpdates.status !== oldLoad.status) {
      const billingError = tonuBillingMessage(oldLoad, sanitizedUpdates.status);
      if (billingError) throw new Error(billingError);
      const transition = canTransitionLoadStatus(oldLoad.status, sanitizedUpdates.status, authUser?.role || 'unknown');
      if (!transition.ok) {
        return Promise.reject(new Error(transition.reason || 'Illegal status transition'));
      }
      const merged = { ...oldLoad, ...sanitizedUpdates } as Load;
      if (sanitizedUpdates.status === LoadStatus.Dispatched) {
        const check = canDispatchLoad({ ...merged, status: LoadStatus.Available });
        if (!check.canDispatch) {
          return Promise.reject(new Error(check.reason || 'Cannot dispatch load'));
        }
      }
      if (sanitizedUpdates.status === LoadStatus.Invoiced) {
        const check = canInvoiceLoad({ ...merged, invoiceId: undefined, status: LoadStatus.Delivered });
        if (!check.canInvoice && !oldLoad.invoiceId) {
          return Promise.reject(new Error(check.reason || 'Cannot invoice load'));
        }
      }
      if (
        sanitizedUpdates.status === LoadStatus.Paid &&
        !oldLoad.invoiceId &&
        oldLoad.status !== LoadStatus.Invoiced
      ) {
        return Promise.reject(new Error('Load must be invoiced before it can be marked Paid'));
      }
    }

    // Get current user for audit logging
    const actorUid = authUser?.uid || 'system';
    const actorRole = authUser?.role || 'viewer';

    // For delivered loads, check if a reason is needed
    const hasAdjustmentReason = reason && reason.trim().length > 0;

    if (isLoadLocked(oldLoad)) {
      const validation = validatePostDeliveryUpdates(oldLoad, sanitizedUpdates);

      // If changes require a reason but none provided, reject
      if (validation.requiresReason && !hasAdjustmentReason) {
        const errorMessage = `Changes to delivered load require a reason. Changed fields: ${validation.changedFields.join(', ')}`;
        console.error('Load update requires reason:', errorMessage);
        return Promise.reject(new Error(errorMessage));
      }

      // Log the adjustment if reason provided (development only)
      if (hasAdjustmentReason && import.meta.env.DEV) {
        console.log(`[ADJUSTMENT] Load ${oldLoad.loadNumber} modified. Reason: ${reason}. Fields: ${validation.changedFields.join(', ')}`);
      }
    }

    // Track adjustments for delivered loads
    const isDelivered = oldLoad.status === LoadStatus.Delivered || oldLoad.status === LoadStatus.Completed;
    const adjustmentEntries: Array<{
      id: string;
      timestamp: string;
      changedBy: string;
      field: string;
      oldValue: any;
      newValue: any;
      reason?: string;
    }> = [];

    if (isDelivered) {
      const changedBy = authUser?.displayName || authUser?.email || 'system';
      const timestamp = new Date().toISOString();

      // Compare each field in updates
      Object.keys(sanitizedUpdates).forEach((key) => {
        const oldValue = (oldLoad as any)[key];
        const newValue = (sanitizedUpdates as any)[key];

        // Only log if value actually changed. A missing value and an empty
        // form field ('' or null) are the same, not a change.
        const isBlank = (v: unknown) => v === undefined || v === null || v === '';
        if (isBlank(oldValue) && isBlank(newValue)) return;
        if (oldValue !== newValue && JSON.stringify(oldValue) !== JSON.stringify(newValue)) {
          adjustmentEntries.push({
            id: generateStopId(),
            timestamp,
            changedBy,
            field: key,
            oldValue,
            newValue,
            reason: reason || `Adjustment to delivered load`
          });
        }
      });
    }

    // Merge adjustment log entries
    const existingAdjustmentLog = oldLoad.adjustmentLog || [];
    const newAdjustmentLog = [...existingAdjustmentLog, ...adjustmentEntries];

    // Lock load if status changed to Delivered or Completed
    const shouldLock = (sanitizedUpdates.status === LoadStatus.Delivered || sanitizedUpdates.status === LoadStatus.Completed) &&
      !oldLoad.isLocked;

    const nextDispatcherId = sanitizedUpdates.dispatcherId !== undefined
      ? sanitizedUpdates.dispatcherId
      : oldLoad.dispatcherId;
    const dispatcher = nextDispatcherId
      ? employees.find(e => e.id === nextDispatcherId)
      : null;
    // Commission follows the load: new money, miles, status or dispatcher means a new amount.
    const commissionPatch = {
      ...(sanitizedUpdates.dispatcherId && dispatcher ? { dispatcherName: getDispatcherAssignmentFields(dispatcher).dispatcherName } : {}),
      ...dispatcherCommissionForUpdate(oldLoad, sanitizedUpdates, dispatcher),
    };

    // Append statusHistory when status changes via generic edit (same trail as updateLoadStatus)
    let statusHistory = oldLoad.statusHistory || [];
    if (sanitizedUpdates.status && sanitizedUpdates.status !== oldLoad.status) {
      statusHistory = [
        ...statusHistory,
        {
          status: sanitizedUpdates.status as LoadStatus,
          timestamp: new Date().toISOString(),
          changedBy: authUser?.displayName || authUser?.email || 'system',
          changedByRole: (authUser?.role as 'admin' | 'dispatcher' | 'driver' | 'viewer') || 'system',
          changedByUserId: actorUid,
          note: reason?.trim() || 'Status changed via load edit',
        },
      ];
    }

    const updatedLoad = {
      ...oldLoad,
      ...sanitizedUpdates,
      ...grandTotalPatchForUpdate(oldLoad, sanitizedUpdates),
      ...driverChangePatch(oldLoad, sanitizedUpdates),
      ...commissionPatch,
      ...tonuStoredPayPatch(oldLoad, { ...oldLoad, ...sanitizedUpdates, statusHistory } as Load),
      ...tonuBillPatch(oldLoad, { ...oldLoad, ...sanitizedUpdates, statusHistory } as Load),
      // Stored driver pay follows the load (new driver, money, miles or status).
      ...driverPayForUpdate(oldLoad, sanitizedUpdates, {
        ...oldLoad, ...sanitizedUpdates, ...grandTotalPatchForUpdate(oldLoad, sanitizedUpdates),
        ...tonuBillPatch(oldLoad, { ...oldLoad, ...sanitizedUpdates, statusHistory } as Load), statusHistory,
      } as Load, drivers.find(d => d.id === (sanitizedUpdates.driverId ?? oldLoad.driverId))),
      statusHistory,
      adjustmentLog: adjustmentEntries.length > 0 ? newAdjustmentLog : oldLoad.adjustmentLog,
      isLocked: shouldLock
        ? true
        : (sanitizedUpdates.isLocked !== undefined ? !!sanitizedUpdates.isLocked : oldLoad.isLocked),
      lockedAt: shouldLock
        ? new Date().toISOString()
        : (sanitizedUpdates.isLocked === false ? undefined : oldLoad.lockedAt),
      updatedAt: nextLoadVersion(oldLoad.updatedAt)
    };

    // Optimistic Update
    setLoads(prev => prev.map(load => load.id === id ? updatedLoad : load));

    try {
      // Save to Firestore
      await updateDocumentWithVersion(
        tenantId || 'default', 'loads', changedLoadFields(oldLoad, updatedLoad, sanitizedUpdates), expectedVersion
      );

      // Audit logging (non-blocking)
      try {
        if (sanitizedUpdates.status && sanitizedUpdates.status !== oldLoad.status) {
          await auditStatusChange(
            tenantId || 'default',
            actorUid,
            actorRole,
            'load',
            id,
            oldLoad.status,
            sanitizedUpdates.status as string,
            `Load ${oldLoad.loadNumber} status changed from ${oldLoad.status} to ${sanitizedUpdates.status}`
          );
        } else if (adjustmentEntries.length > 0) {
          await auditAdjustment(
            tenantId || 'default',
            actorUid,
            actorRole,
            'load',
            id,
            oldLoad,
            updatedLoad,
            reason || 'Adjustment to delivered load',
            `Adjusted load ${oldLoad.loadNumber}`
          );
        } else {
          await auditUpdate(
            tenantId || 'default',
            actorUid,
            actorRole,
            'load',
            id,
            oldLoad,
            updatedLoad,
            `Updated load ${oldLoad.loadNumber}`
          );
        }
      } catch (auditError) {
        logger.warn('[TMSContext] Failed to write audit log', { error: auditError, loadId: id });
      }

      // Trigger workflow for status changes (non-blocking)
      if (sanitizedUpdates.status && sanitizedUpdates.status !== oldLoad.status) {
        try {
          const createdTasks = await triggerLoadStatusChanged(
            tenantId || 'default',
            id,
            oldLoad.status,
            sanitizedUpdates.status as string,
            {
              loadNumber: updatedLoad.loadNumber,
              driverId: updatedLoad.driverId,
              dispatcherId: updatedLoad.dispatcherId,
              customerName: updatedLoad.customerName,
              brokerName: updatedLoad.brokerName,
              isFactored: updatedLoad.isFactored,
            }
          );

          if (sanitizedUpdates.status === LoadStatus.Delivered || sanitizedUpdates.status === LoadStatus.Completed) {
            await triggerLoadDelivered(tenantId || 'default', id, {
              loadNumber: updatedLoad.loadNumber,
              driverId: updatedLoad.driverId,
              deliveryDate: updatedLoad.deliveryDate,
            });
          }

          if (createdTasks.length > 0 || sanitizedUpdates.status) {
            const nextLoads = loads.map(l => (l.id === id ? updatedLoad : l));
            syncTasks(nextLoads, invoices);
          }
        } catch (workflowError) {
          logger.warn('[TMSContext] Error triggering workflow', { error: workflowError, loadId: id });
        }
      }

      // AUTO-SYNC: Update associated invoice when load rate/amount changes
      const rateChanged = sanitizedUpdates.rate !== undefined && sanitizedUpdates.rate !== oldLoad.rate;
      const grandTotalChanged = sanitizedUpdates.grandTotal !== undefined && sanitizedUpdates.grandTotal !== oldLoad.grandTotal;
      const brokerChanged = sanitizedUpdates.brokerName !== undefined && sanitizedUpdates.brokerName !== oldLoad.brokerName;

      if (rateChanged || grandTotalChanged || brokerChanged) {
        const linkedInvoice = invoices.find(inv =>
          inv.loadId === id || inv.loadIds?.includes(id) || updatedLoad.invoiceId === inv.id
        );

        if (linkedInvoice) {
          const linkedLoadIds = linkedInvoice.loadIds || (linkedInvoice.loadId ? [linkedInvoice.loadId] : []);
          const linkedLoads = loads.filter(l => linkedLoadIds.includes(l.id))
            .map(l => l.id === id ? updatedLoad : l);
          const newAmount = calculateInvoiceTotal(linkedLoads);

          const invoiceUpdates: Partial<Invoice> = {
            amount: newAmount,
            updatedAt: new Date().toISOString(),
          };

          if (brokerChanged && sanitizedUpdates.brokerName) {
            invoiceUpdates.brokerName = sanitizedUpdates.brokerName;
            invoiceUpdates.customerName = sanitizedUpdates.brokerName;
          }

          setInvoices(prev => prev.map(inv =>
            inv.id === linkedInvoice.id
              ? { ...inv, ...invoiceUpdates }
              : inv
          ));

          logger.debug('[TMSContext] Invoice synced', {
            invoiceNumber: linkedInvoice.invoiceNumber,
            newAmount,
          });
        }
      }

      // AUTO-SYNC: Update associated PlannedLoad status when Load status changes (TruckingOffice workflow)
      if (sanitizedUpdates.status && sanitizedUpdates.status !== oldLoad.status) {
        const linkedPlannedLoad = findPlanForStatus(updatedLoad, plannedLoads);

        if (linkedPlannedLoad) {
          // Map LoadStatus to PlannedLoadStatus and currentStep
          const statusToPlannedStatus: Record<string, { status: PlannedLoadStatus; step: number }> = {
            [LoadStatus.Available]: { status: 'planned', step: 1 },
            [LoadStatus.Dispatched]: { status: 'dispatched', step: 2 },
            [LoadStatus.InTransit]: { status: 'in_transit', step: 3 },
            [LoadStatus.Delivered]: { status: 'delivered', step: 4 },
            [LoadStatus.DeliveredWithBOL]: { status: 'delivered_with_bol', step: 5 },
            [LoadStatus.Invoiced]: { status: 'invoiced', step: 6 },
            [LoadStatus.Paid]: { status: 'paid', step: 7 },
            [LoadStatus.Completed]: { status: 'delivered', step: 4 }, // Legacy mapping
          };

          const mapping = statusToPlannedStatus[sanitizedUpdates.status];
          if (mapping) {
            updatePlannedLoad(linkedPlannedLoad.id, {
              status: mapping.status,
              currentStep: mapping.step,
            });
            logger.debug('[TMSContext] PlannedLoad synced with Load status', {
              plannedLoadId: linkedPlannedLoad.id,
              newStatus: mapping.status,
              newStep: mapping.step,
            });
          }
        }
      }

      logger.info('[TMSContext] Load updated successfully', {
        tenantId,
        loadId: id,
        hasStatusChange: sanitizedUpdates.status && sanitizedUpdates.status !== oldLoad.status,
        hasAdjustments: adjustmentEntries.length > 0,
      });

    } catch (error) {
      // Rollback optimistic update
      setLoads(prev => prev.map(load => load.id === id ? oldLoad : load));
      // One message with the real reason (for example "changed by someone else"),
      // marked as shown so the page does not show it again.
      const alreadyShown = !!(error && typeof error === 'object' && (error as { userNotified?: boolean }).userNotified);
      if (!alreadyShown) notifications.error(saveFailMessage(error, 'Failed to save load.'));
      if (error && typeof error === 'object') (error as { userNotified?: boolean }).userNotified = true;

      errorHandler.handle(
        error,
        {
          operation: 'update load',
          tenantId: tenantId || 'default',
          userId: authUser?.uid,
          metadata: { loadId: id, loadNumber: oldLoad.loadNumber },
        },
        { severity: ErrorSeverity.HIGH, notifyUser: false }
      );

      throw error;
    }
  };

  /**
   * Update load status with required person name and role tracking.
   * This function should be used for all status changes to ensure proper audit trail.
   *
   * @param id - Load ID
   * @param newStatus - New status to set
   * @param statusChangeInfo - Required info: changedByName, changedByRole, optional note
   */
  const refreshLoad = async (id: string): Promise<void> => {
    const fresh = await getLoadById(tenantId || 'default', id);
    if (!fresh) throw new Error('Load not found.');
    setLoads(prev => prev.map(l => l.id === id ? fresh : l));
  };

  const updateLoadStatus = async (
    id: string,
    newStatus: LoadStatus,
    statusChangeInfo: StatusChangeInfo
  ): Promise<void> => {
    if (loadStatusChangeIsLocked(newStatus)) {
      try { guardClosedMonth(loadMonthKey(loads.find(l => l.id === id) || {})); } catch (error) { return Promise.reject(error); }
    }
    const load = loads.find(l => l.id === id);
    if (!load) {
      return Promise.reject(new Error('Load not found'));
    }
    if (newStatus === LoadStatus.TONU && !(Number(load.tonuFee) > 0)) return Promise.reject(new Error('Enter the TONU fee first'));

    // Validate required fields
    if (!statusChangeInfo.changedByName || statusChangeInfo.changedByName.trim() === '') {
      return Promise.reject(new Error('Name of person making the change is required'));
    }

    if (!statusChangeInfo.changedByRole) {
      return Promise.reject(new Error('Role (admin/dispatcher/driver/viewer) is required'));
    }

    const billingError = tonuBillingMessage(load, newStatus);
    if (billingError) throw new Error(billingError);
    const transition = canTransitionLoadStatus(load.status, newStatus, authUser?.role || 'unknown');
    if (!transition.ok) {
      return Promise.reject(new Error(transition.reason || 'Illegal status transition'));
    }
    if (newStatus === LoadStatus.Dispatched) {
      const check = canDispatchLoad({ ...load, status: LoadStatus.Available });
      if (!check.canDispatch) {
        return Promise.reject(new Error(check.reason || 'Cannot dispatch load'));
      }
    }
    if (newStatus === LoadStatus.Invoiced && !load.invoiceId) {
      const check = canInvoiceLoad({ ...load, status: LoadStatus.Delivered, invoiceId: undefined });
      if (!check.canInvoice) {
        return Promise.reject(new Error(check.reason || 'Cannot invoice load'));
      }
    }
    if (newStatus === LoadStatus.Paid && load.status !== LoadStatus.Invoiced && !load.invoiceId) {
      return Promise.reject(new Error('Load must be invoiced before it can be marked Paid'));
    }

    const now = new Date().toISOString();
    const actorUid = authUser?.uid || 'system';

    // Create new status history entry
    const newStatusEntry = {
      status: newStatus,
      timestamp: now,
      changedBy: statusChangeInfo.changedByName.trim(),
      changedByRole: statusChangeInfo.changedByRole,
      changedByUserId: actorUid,
      note: statusChangeInfo.note?.trim() || undefined,
    };

    // Build updated status history
    const existingHistory = load.statusHistory || [];
    const updatedStatusHistory = [...existingHistory, newStatusEntry];

    // Determine if load should be locked
    const shouldLock = (newStatus === LoadStatus.Delivered || newStatus === LoadStatus.Completed) && !load.isLocked;

    // Build the updates
    const updates: Partial<Load> = {
      status: newStatus,
      statusHistory: updatedStatusHistory,
      updatedAt: nextLoadVersion(load.updatedAt),
      changedBy: statusChangeInfo.changedByName.trim(),
    };

    // Add lock info if needed
    if (shouldLock) {
      updates.isLocked = true;
      updates.lockedAt = now;
    }

    Object.assign(updates, tonuStoredPayPatch(load, { ...load, ...updates } as Load));
    Object.assign(updates, tonuBillPatch(load, { ...load, ...updates } as Load));
    // A status change (for example to TONU) can change pay and commission: keep the stored amounts right.
    Object.assign(updates, driverPayForUpdate(load, { status: newStatus }, { ...load, ...updates } as Load, drivers.find(d => d.id === load.driverId)));
    Object.assign(updates, dispatcherCommissionForUpdate(load, { status: newStatus, ...(updates.grandTotal !== undefined ? { grandTotal: updates.grandTotal } : {}) }, employees.find(e => e.id === load.dispatcherId)));

    // Log the status change
    logger.info('[TMSContext] Load status changed', {
      loadId: id,
      loadNumber: load.loadNumber,
      oldStatus: load.status,
      newStatus,
      changedBy: statusChangeInfo.changedByName,
      changedByRole: statusChangeInfo.changedByRole,
      changedByUserId: actorUid,
      note: statusChangeInfo.note,
      timestamp: now,
    });

    // Optimistic update
    const updatedLoad = { ...load, ...updates };
    setLoads(prev => prev.map(l => l.id === id ? updatedLoad : l));

    try {
      // Save to Firestore
      await updateDocumentWithVersion(
        tenantId || 'default', 'loads', changedLoadFields(load, updatedLoad), load.updatedAt
      );

      // Audit logging
      try {
        await auditStatusChange(
          tenantId || 'default',
          actorUid,
          statusChangeInfo.changedByRole,
          'load',
          id,
          load.status,
          newStatus,
          `Load ${load.loadNumber} status changed from ${load.status} to ${newStatus} by ${statusChangeInfo.changedByName} (${statusChangeInfo.changedByRole})${statusChangeInfo.note ? ` - Note: ${statusChangeInfo.note}` : ''}`
        );
      } catch (auditError) {
        logger.warn('[TMSContext] Failed to write status change audit log', { error: auditError, loadId: id });
      }

      // Trigger workflow for status changes
      try {
        await triggerLoadStatusChanged(
          tenantId || 'default',
          id,
          load.status,
          newStatus,
          {
            loadNumber: updatedLoad.loadNumber,
            driverId: updatedLoad.driverId,
            dispatcherId: updatedLoad.dispatcherId,
            customerName: updatedLoad.customerName,
            brokerName: updatedLoad.brokerName,
            isFactored: updatedLoad.isFactored,
          }
        );

        if (newStatus === LoadStatus.Delivered || newStatus === LoadStatus.Completed) {
          await triggerLoadDelivered(tenantId || 'default', id, {
            loadNumber: updatedLoad.loadNumber,
            driverId: updatedLoad.driverId,
            deliveryDate: updatedLoad.deliveryDate,
          });
        }

        const nextLoads = loads.map(l => (l.id === id ? updatedLoad : l));
        syncTasks(nextLoads, invoices);
      } catch (workflowError) {
        logger.warn('[TMSContext] Error triggering workflow for status change', { error: workflowError, loadId: id });
      }

      console.log(`✅ Load ${load.loadNumber} status changed to ${newStatus} by ${statusChangeInfo.changedByName} (${statusChangeInfo.changedByRole}) at ${now}`);

    } catch (error) {
      // Rollback optimistic update
      setLoads(prev => prev.map(l => l.id === id ? load : l));

      errorHandler.handle(
        error,
        {
          operation: 'update load status',
          tenantId: tenantId || 'default',
          userId: authUser?.uid,
          metadata: {
            loadId: id,
            loadNumber: load.loadNumber,
            oldStatus: load.status,
            newStatus,
            changedBy: statusChangeInfo.changedByName,
            changedByRole: statusChangeInfo.changedByRole,
          },
        },
        { severity: ErrorSeverity.HIGH }
      );

      throw error;
    }
  };

  const deleteLoad = async (id: string, _force: boolean = false) => {
    const statusLoad = loads.find(l => l.id === id);
    guardClosedMonth(loadMonthKey(statusLoad || {}));
    const load = loads.find(l => l.id === id);
    if (!load) return;

    // Financial integrity: never leave orphan invoices/settlements by unlinking alone.
    const linkedInvoices = invoices.filter(inv =>
      inv.loadId === id || inv.loadIds?.includes(id) || load.invoiceId === inv.id
    );
    const linkedSettlements = settlements.filter(sett =>
      sett.loadId === id ||
      sett.loadIds?.includes(id) ||
      sett.loads?.some(snapshot => snapshot.loadId === id) ||
      load.settlementId === sett.id ||
      load.dispatcherSettlementId === sett.id
    );

    if (linkedInvoices.length > 0 || load.invoiceId) {
      const invoiceList = linkedInvoices.map(inv => inv.invoiceNumber || inv.id).join(', ')
        || load.invoiceId;
      throw new Error(
        `Cannot delete load ${load.loadNumber}: it is linked to invoice(s) ${invoiceList}. ` +
          `Delete or void the invoice first so AR stays accurate.`
      );
    }
    if (linkedSettlements.length > 0 || load.settlementId || load.dispatcherSettlementId) {
      const settlementList = linkedSettlements.map(sett => sett.settlementNumber || sett.id).join(', ')
        || load.settlementId
        || load.dispatcherSettlementId;
      throw new Error(
        `Cannot delete load ${load.loadNumber}: it is linked to settlement(s) ${settlementList}. ` +
          `Delete or void the settlement first so driver payables stay accurate.`
      );
    }

    const tripId = load.tripId || null;
    const linkedTrip = tripId ? trips.find(t => t.id === tripId) : undefined;
    const remainingTripLoads = tripId
      ? loads.filter(l => l.id !== id && l.tripId === tripId)
      : [];
    const tid = tenantId || 'default';
    const linkedPlannedForLoad = resolveLinkedPlannedLoads(load, plannedLoads, linkedTrip);
    const plannedToDelete = linkedTrip && remainingTripLoads.length === 0
      ? resolvePlannedLoadsForTripCascade(linkedTrip, plannedLoads, remainingTripLoads)
      : linkedPlannedForLoad;
    const plannedDeleteIds = new Set(plannedToDelete.map(pl => pl.id));
    const originalTrips = [...trips];
    const originalLoads = [...loads];
    const originalPlannedLoads = [...plannedLoads];

    setLoads(prev => prev.filter(l => l.id !== id));
    if (plannedDeleteIds.size > 0) {
      setPlannedLoads(prev => prev.filter(pl => !plannedDeleteIds.has(pl.id)));
    }

    // Optimistically prune / recalculate trip shell
    if (linkedTrip) {
      if (remainingTripLoads.length === 0) {
        setTrips(prev => prev.filter(t => t.id !== linkedTrip.id));
      } else {
        const revenue = remainingTripLoads.reduce((sum, l) => sum + getLoadRevenue(l), 0);
        const totalMiles = remainingTripLoads.reduce((sum, l) => sum + (Number(l.miles) || 0), 0);
        const driverPay = remainingTripLoads.reduce((sum, l) => sum + (Number(l.driverTotalGross) || 0), 0);
        setTrips(prev => prev.map(t =>
          t.id === linkedTrip.id
            ? {
                ...t,
                revenue,
                totalMiles,
                driverPay,
                plannedLoadIds: (t.plannedLoadIds || []).filter(plId => !plannedDeleteIds.has(plId)),
                updatedAt: new Date().toISOString(),
              }
            : t
        ));
      }
    }

    try {
      await deleteLoadWithUnlink({
        tenantId: tid,
        loadId: id,
        invoices: [],
        settlements: [],
      });

      await Promise.all(
        plannedToDelete.map(async (pl) => {
          await firestoreDeletePlannedLoad(tid, pl.id);
          await releaseUniqueKey({
            tenantId: tid,
            kind: 'plannedDispatch',
            value: pl.id,
            entityId: pl.tripId || tripId || id,
          }).catch(() => {});
        })
      );

      if (linkedTrip) {
        if (remainingTripLoads.length === 0) {
          await firestoreDeleteTrip(tid, linkedTrip.id);
        } else {
          const revenue = remainingTripLoads.reduce((sum, l) => sum + getLoadRevenue(l), 0);
          const totalMiles = remainingTripLoads.reduce((sum, l) => sum + (Number(l.miles) || 0), 0);
          const driverPay = remainingTripLoads.reduce((sum, l) => sum + (Number(l.driverTotalGross) || 0), 0);
          const updatedTrip: Trip = {
            ...linkedTrip,
            revenue,
            totalMiles,
            driverPay,
            plannedLoadIds: (linkedTrip.plannedLoadIds || []).filter(plId => !plannedDeleteIds.has(plId)),
            updatedAt: new Date().toISOString(),
          };
          await saveTrip(tid, updatedTrip);
        }
      }

      if (load.loadNumber) {
        await releaseUniqueKey({
          tenantId: tid,
          kind: 'loadNumber',
          value: load.loadNumber,
          entityId: id,
        }).catch(() => {});
      }

      logger.info('[TMSContext] Load deleted successfully', {
        tenantId,
        loadId: id,
        loadNumber: load.loadNumber,
        tripId: tripId || undefined,
        cascadedPlannedLoadIds: [...plannedDeleteIds],
      });
    } catch (error) {
      setLoads(originalLoads);
      setTrips(originalTrips);
      setPlannedLoads(originalPlannedLoads);

      errorHandler.handle(
        error,
        {
          operation: 'delete load',
          tenantId: tenantId || 'default',
          userId: authUser?.uid,
          metadata: { loadId: id, loadNumber: load.loadNumber },
        },
        { severity: ErrorSeverity.HIGH }
      );

      throw error;
    }
  };

  // Employee functions
  /**
   * R2b-2: an admin who saves an employee with an email and App Role gives that person
   * sign-in access to this company with that role, and the login is linked to the employee.
   * The employee is saved either way; if the person has not signed in yet, say so.
   */
  const syncEmployeeAccess = (emp: Employee, previous?: Employee) => {
    if (authUser?.role !== 'admin' || !authUser.uid || !tenantId) return;
    if (!emp.email || !emp.appRole) return;
    if (previous && previous.email === emp.email && previous.appRole === emp.appRole && previous.linkedUserId) return;
    grantCompanyAccess({
      tenantId, email: emp.email, uid: emp.linkedUserId, role: emp.appRole as UserRole, actorUid: authUser.uid,
    }).then(uid => {
      if (uid === emp.linkedUserId) return;
      const linked = { ...emp, linkedUserId: uid };
      setEmployees(prev => prev.map(e => (e.id === emp.id ? { ...e, linkedUserId: uid } : e)));
      saveEmployee(tenantId, linked).catch(e => console.error('Failed to link employee login:', e));
    }).catch(e => {
      notifications.warning(e instanceof AccessError ? e.message : 'Saved, but sign-in access could not be updated. Try again from Company access.');
    });
  };

  const addEmployee = async (input: NewEmployeeInput): Promise<void> => {
    for (const [key, label] of [['perMileRate', 'Per-mile rate'], ['percentage', 'Pay percentage'], ['flatRate', 'Flat rate'], ['weeklyInsurance', 'Weekly insurance']] as const) {
      const value = (input.payment as Record<string, unknown> | undefined)?.[key];
      if (value !== undefined) {
        const check = validateNonNegative(value, label);
        if (!check.ok) { alert(check.error); return; }
      }
    }
    const newEmployee: Employee = {
      ...sanitizeDriverSsn(input as Driver),
      id: generateRecordId(),
      employeeNumber: input.employeeNumber || input.driverNumber || `EMP-${employees.length + 101}`,
      employeeType: input.employeeType || 'driver', // Default to driver if not specified
      // Set legacy type field based on employeeType
      type: input.type || (input.employeeType === 'owner' ? 'OwnerOperator' : 'Company'),
      driverNumber: input.driverNumber || input.employeeNumber, // Legacy compatibility
      createdAt: new Date().toISOString(),
    };
    const previous = employees;
    setEmployees(prev => [...prev, newEmployee]);
    try {
      await saveEmployee(tenantId || 'default', newEmployee);
    } catch (e) {
      setEmployees(previous);
      console.error('Failed to save employee:', e);
      alert('Failed to save employee: ' + (e instanceof Error ? e.message : 'Unknown error'));
      throw e instanceof Error ? e : new Error('Failed to save employee');
    }
    syncEmployeeAccess(newEmployee);
  };

  const updateEmployee = (id: string, updates: Partial<Employee>) => {
    const employee = employees.find(e => e.id === id);
    if (!employee) return;
    try { assertCurrentVersion(employee.updatedAt, updates.updatedAt); } catch (error) { alert((error as Error).message); return; }
    for (const [key, label] of [['perMileRate', 'Per-mile rate'], ['percentage', 'Pay percentage'], ['flatRate', 'Flat rate'], ['weeklyInsurance', 'Weekly insurance']] as const) {
      const value = (updates.payment as Record<string, unknown> | undefined)?.[key];
      if (value !== undefined) {
        const check = validateNonNegative(value, label);
        if (!check.ok) { alert(check.error); return; }
      }
    }
    const safeUpdates = sanitizeDriverSsn(updates as Driver);
    const history = appendEmployeeHistory(employee, safeUpdates as Partial<Employee>, authUser?.email || authUser?.uid);
    const statusPatch: Partial<Employee> = {};
    if (updates.status && updates.status !== 'active' && employee.status === 'active') {
      statusPatch.deactivatedAt = new Date().toISOString();
    }
    if (updates.status === 'active' && employee.status !== 'active') {
      statusPatch.deactivatedAt = undefined;
    }

    const updatedEmployee: Employee = {
      ...employee,
      ...safeUpdates,
      ...statusPatch,
      history,
      driverNumber: updates.employeeNumber || employee.employeeNumber || employee.driverNumber,
      employeeNumber: updates.employeeNumber || employee.employeeNumber || employee.driverNumber,
      type: updates.type || (updates.employeeType === 'owner_operator' || updates.employeeType === 'owner'
        ? 'OwnerOperator'
        : employee.type) || 'Company',
      updatedAt: new Date().toISOString(),
    };

    const previousEmployees = employees;
    setEmployees(prev => prev.map(emp => emp.id === id ? updatedEmployee : emp));
    saveEmployee(tenantId || 'default', updatedEmployee).catch(e => {
      setEmployees(previousEmployees);
      console.error('Failed to save employee:', e);
      alert('Failed to save employee: ' + (e instanceof Error ? e.message : 'Unknown error'));
    });
    if (updates.appRole != null || updates.email != null) syncEmployeeAccess(updatedEmployee, employee);
  };

  const deleteEmployee = (id: string) => {
    const employee = employees.find(e => e.id === id);
    if (!employee) return;
    const personReason = personDeleteBlockReason(employee, loads, settlements);
    if (personReason) {
      if (window.confirm(`${personReason}\n\nMark this person inactive instead?`)) updateEmployee(id, { status: 'inactive' });
      return;
    }

    const linkedLoads = loads.filter(load => load.driverId === id || load.dispatcherId === id);
    const linkedTrips = trips.filter(t => t.driverId === id || t.dispatcherId === id);
    const linkedSettlements = settlements.filter(
      s => s.driverId === id || s.dispatcherId === id || s.payeeId === id
    );
    const linkedExpenses = expenses.filter(e => e.driverId === id);
    const totalLinks =
      linkedLoads.length + linkedTrips.length + linkedSettlements.length + linkedExpenses.length;

    if (totalLinks > 0) {
      const employeeName = `${employee.firstName} ${employee.lastName}`.trim() || 'This employee';
      alert(
        `${employeeName} is linked to historical records:\n` +
          `• ${linkedLoads.length} load(s)\n` +
          `• ${linkedTrips.length} trip(s)\n` +
          `• ${linkedSettlements.length} settlement(s)\n` +
          `• ${linkedExpenses.length} expense(s)\n\n` +
          'Deletion is blocked to preserve history. Use Deactivate instead.'
      );
      return;
    }

    if (!window.confirm(`Permanently delete ${employee.firstName} ${employee.lastName}? This cannot be undone.`)) {
      return;
    }

    setEmployees(prev => prev.filter(emp => emp.id !== id));
    firestoreDeleteEmployee(tenantId || 'default', id).catch(e => console.error('Failed to delete employee:', e));
  };

  // Legacy driver functions (for backward compatibility)
  const addDriver = (input: NewDriverInput) => {
    addEmployee({
      ...input,
      employeeType: 'driver', // Drivers always have employeeType 'driver'
      employeeNumber: input.driverNumber,
    });
  };

  const updateDriver = (id: string, updates: Partial<Driver>) => {
    updateEmployee(id, {
      ...updates,
      employeeType: 'driver', // Drivers always have employeeType 'driver'
      employeeNumber: updates.driverNumber || updates.employeeNumber,
    });
  };

  const deleteDriver = (id: string) => {
    deleteEmployee(id);
  };

  const addTruck = async (input: NewTruckInput): Promise<string> => {
    const number = (input.number || input.truckNumber || '').trim();
    validateTruckNumber(number, trucks);
    const newTruck: Truck = {
      ...input,
      number,
      truckNumber: number,
      id: generateRecordId(),
      createdAt: new Date().toISOString(),
    };
    const previous = trucks;
    setTrucks(prev => [...prev, newTruck]);
    try {
      await saveTruck(tenantId || 'default', newTruck);
    } catch (e) {
      setTrucks(previous);
      console.error('Failed to save truck:', e);
      throw e instanceof Error ? e : new Error('Failed to save truck');
    }
    return newTruck.id; // Return the ID so it can be used immediately
  };

  const updateTruck = (id: string, updates: Partial<Truck>) => {
    const truck = trucks.find(t => t.id === id);
    const synced =
      updates.number !== undefined || updates.truckNumber !== undefined
        ? {
            ...updates,
            number: (updates.number ?? updates.truckNumber ?? truck?.number ?? '').toString(),
            truckNumber: (updates.truckNumber ?? updates.number ?? truck?.truckNumber ?? '').toString(),
          }
        : updates;
    const updatedTruck = truck ? { ...truck, ...synced, updatedAt: new Date().toISOString() } : null;

    setTrucks(prev => prev.map(t => t.id === id ? updatedTruck! : t));
    if (updatedTruck) {
      saveTruck(tenantId || 'default', updatedTruck).catch(e => { console.error('Failed to save truck:', e); alert('Failed to save truck: ' + (e instanceof Error ? e.message : 'Unknown error')); });
    }
  };

  const deleteTruck = (id: string) => {
    const truck = trucks.find(t => t.id === id);
    if (!truck) return;
    const reason = truckDeleteBlockReason(truck, loads, trips);
    if (reason) {
      if (window.confirm(`${reason}\n\nMark this truck inactive instead?`)) updateTruck(id, { status: 'inactive' });
      return;
    }
    if (!window.confirm(`Permanently delete truck ${truck.number || truck.truckNumber}?`)) return;
    setTrucks(prev => prev.filter(t => t.id !== id));
    firestoreDeleteTruck(tenantId || 'default', id).catch(e => alert('Failed to delete truck: ' + (e instanceof Error ? e.message : 'Unknown error')));
  };

  const addTrailer = (input: NewTrailerInput): string => {
    const newTrailer: Trailer = {
      ...input,
      id: generateRecordId(),
      createdAt: new Date().toISOString(),
    };
    setTrailers([...trailers, newTrailer]);
    saveTrailer(tenantId || 'default', newTrailer).catch(e => console.error('Failed to save trailer:', e));
    return newTrailer.id;
  };

  const updateTrailer = (id: string, updates: Partial<Trailer>) => {
    const trailer = trailers.find(t => t.id === id);
    const updatedTrailer = trailer ? { ...trailer, ...updates, updatedAt: new Date().toISOString() } : null;

    setTrailers(prev => prev.map(t => t.id === id ? updatedTrailer! : t));
    if (updatedTrailer) {
      saveTrailer(tenantId || 'default', updatedTrailer).catch(e => console.error('Failed to save trailer:', e));
    }
  };

  const deleteTrailer = async (id: string) => {
    const trailer = trailers.find(t => t.id === id);
    if (!trailer) return;
    const reason = trailerDeleteBlockReason(trailer, loads);
    if (reason) {
      if (window.confirm(`${reason}\n\nMark this trailer inactive instead?`)) updateTrailer(id, { status: 'inactive' });
      return;
    }
    if (!window.confirm(`Permanently delete trailer ${trailer.trailerNumber}?`)) return;
    await deleteThenUpdate(
      () => firestoreDeleteTrailer(tenantId || 'default', id),
      () => setTrailers(prev => prev.filter(t => t.id !== id)),
      (e) => alert('Failed to delete trailer: ' + (e instanceof Error ? e.message : 'Unknown error'))
    );
  };

  const addInvoice = async (input: Omit<Invoice, 'id'>) => {
    guardClosedMonth(monthKeyOf(input.date));
    input = inferInvoiceFactoring(input, loads);
    const amountCheck = validateInvoiceAmount(input.amount);
    if (!amountCheck.ok) throw new Error(amountCheck.error);
    // Invoice number uniqueness (case-insensitive)
    const proposedNumber = (input.invoiceNumber || '').trim();
    if (proposedNumber) {
      const dup = invoices.find(
        inv => (inv.invoiceNumber || '').trim().toLowerCase() === proposedNumber.toLowerCase()
      );
      if (dup) {
        throw new Error(`Invoice number "${proposedNumber}" already exists (${dup.id}). Use a unique number.`);
      }
    }

    // Clamp factoring percent to 0–100
    if (input.isFactored && input.factoringFeePercent != null) {
      const pct = Number(input.factoringFeePercent);
      if (!Number.isFinite(pct) || pct < 0 || pct > 100) {
        throw new Error('Factoring fee percentage must be between 0 and 100.');
      }
      input = { ...input, factoringFeePercent: pct };
    }

    // DUPLICATE PREVENTION: Check if any of the loads already have an invoice
    const loadIdsToInvoice = input.loadIds || (input.loadId ? [input.loadId] : []);
    const invoiceFlightKey = proposedNumber
      ? `inv:${proposedNumber.toLowerCase()}`
      : `loads:${[...loadIdsToInvoice].sort().join(',')}`;
    if (inFlightInvoiceKeys.has(invoiceFlightKey)) {
      throw new Error('Invoice creation already in progress. Please wait.');
    }
    for (const loadId of loadIdsToInvoice) {
      if (inFlightInvoiceKeys.has(`load:${loadId}`)) {
        throw new Error('One or more selected loads are already being invoiced.');
      }
    }
    inFlightInvoiceKeys.add(invoiceFlightKey);
    loadIdsToInvoice.forEach(id => inFlightInvoiceKeys.add(`load:${id}`));
    try {
      return await addInvoiceInner(input, loadIdsToInvoice);
    } finally {
      inFlightInvoiceKeys.delete(invoiceFlightKey);
      loadIdsToInvoice.forEach(id => inFlightInvoiceKeys.delete(`load:${id}`));
    }
  };

  const addInvoiceInner = async (input: Omit<Invoice, 'id'>, loadIdsToInvoice: string[]) => {

    if (loadIdsToInvoice.length > 0) {
      // Check if any load is already invoiced
      const alreadyInvoicedLoadIds: string[] = [];

      loadIdsToInvoice.forEach(loadId => {
        // Check if load already has invoiceId
        const load = loads.find(l => l.id === loadId);
        if (load?.invoiceId) {
          alreadyInvoicedLoadIds.push(loadId);
        }

        // Check if any existing invoice references this load
        const existingInvoice = invoices.find(inv =>
          inv.loadIds?.includes(loadId) || inv.loadId === loadId
        );
        if (existingInvoice && !alreadyInvoicedLoadIds.includes(loadId)) {
          alreadyInvoicedLoadIds.push(loadId);
        }
      });

      if (alreadyInvoicedLoadIds.length > 0) {
        console.warn('[INVOICE] Duplicate prevention: Loads already have invoices:', alreadyInvoicedLoadIds);
        // Filter out already invoiced loads
        const filteredLoadIds = loadIdsToInvoice.filter(id => !alreadyInvoicedLoadIds.includes(id));
        if (filteredLoadIds.length === 0) {
          const nums = alreadyInvoicedLoadIds
            .map(id => loads.find(l => l.id === id)?.loadNumber || id)
            .join(', ');
          throw new Error(
            `Cannot create invoice — selected load(s) are already invoiced (${nums}). ` +
              `Delete or unlink the existing invoice first, or pick different loads.`
          );
        }
        // Update input to only include non-invoiced loads
        input = { ...input, loadIds: filteredLoadIds };
      }
    }

    const invoiceLoadIds = input.loadIds || (input.loadId ? [input.loadId] : []);
    let amount = input.amount || 0;
    if (invoiceLoadIds.length > 0) {
      const selected = loads.filter(load => invoiceLoadIds.includes(load.id));
      if (selected.length !== invoiceLoadIds.length) {
        throw new Error('Review the selected loads. A load is missing or selected more than once.');
      }
      for (const load of selected.filter(isTonuLoad)) {
        const check = canInvoiceLoad(load);
        if (!check.canInvoice) throw new Error(check.reason);
      }
      amount = calculateInvoiceTotal(selected);
      input = { ...input, amount };
      if (input.isFactored) {
        const feePct = input.factoringFeePercent || resolveDefaultFactoringPercent(factoringCompanies);
        const feeAmount = roundFactoringFee(amount, feePct);
        input = {
          ...input,
          factoringFee: feeAmount,
          netFundedAmount: Math.round((amount - feeAmount) * 100) / 100,
        };
      }
    }

    const invoiceId = generateRecordId();
    const invoiceNumber = input.invoiceNumber || generateUniqueInvoiceNumber(tenantId, invoices);

    // Transactional uniqueness claim (cross-tab / concurrent create)
    await claimUniqueKey({
      tenantId: tenantId || 'default',
      kind: 'invoiceNumber',
      value: invoiceNumber,
      entityId: invoiceId,
    });

    let factoringExtras: Partial<Invoice> = {};
    let pendingFactoringTx: FactoringTransaction | null = null;

    if (input.isFactored) {
      const feePct = input.factoringFeePercent || resolveDefaultFactoringPercent(factoringCompanies);
      const gross = amount;
      const feeAmount = input.factoringFee ?? roundFactoringFee(gross, feePct);
      const netFunded = input.netFundedAmount ?? Math.round((gross - feeAmount) * 100) / 100;
      const txId = `ftx_${invoiceId}`;
      const today = formatLocalDate(new Date());
      pendingFactoringTx = {
        id: txId,
        invoiceId,
        invoiceNumber: input.invoiceNumber,
        factoringCompanyId: input.factoringCompanyId,
        factoringCompanyName: input.factoringCompanyName,
        loadIds: invoiceLoadIds,
        grossAmount: gross,
        feePercentage: feePct,
        feeAmount,
        netFundedAmount: netFunded,
        submittedDate: input.factoredDate || today,
        fundingStatus: 'submitted',
        recourseStatus: 'none',
        createdAt: new Date().toISOString(),
      };
      factoringExtras = {
        factoringFeePercent: feePct,
        factoringFee: feeAmount,
        netFundedAmount: netFunded,
        fundingStatus: 'submitted',
        factorSubmittedDate: input.factoredDate || today,
        factoringTransactionId: txId,
      };
    }

    const newInvoice: Invoice = {
      ...input,
      ...factoringExtras,
      amount,
      id: invoiceId,
      invoiceNumber,
      createdAt: new Date().toISOString(),
    };

    // Link invoice to loads and update Load status to 'invoiced' (TruckingOffice Step 6)
    const linkedFees = getInvoiceFeeAllocations(loads, [newInvoice], factoringCompanies);
    const linkedLoadDocs: ReturnType<typeof changedLoadFields>[] = [];
    const nextLoads =
      invoiceLoadIds.length > 0
        ? loads.map(load => {
            if (!invoiceLoadIds.includes(load.id)) return load;
            const linked: Load = {
              ...load,
              updatedAt: nextLoadVersion(load.updatedAt),
              ...buildInvoiceLinkedLoadPatch(load, newInvoice, authUser as User | null, factoringCompanies, linkedFees),
            };
            linkedLoadDocs.push(changedLoadFields(load, linked));
            return linked;
          })
        : loads;

    // Atomic: invoice + all load links succeed or fail together
    try {
      await commitParentWithLinkedLoads({
        tenantId: tenantId || 'default',
        parentCollection: 'invoices',
        parent: newInvoice as unknown as { id: string } & Record<string, unknown>,
        linkedLoads: linkedLoadDocs,
      });
    } catch (e) {
      await releaseUniqueKey({
        tenantId: tenantId || 'default',
        kind: 'invoiceNumber',
        value: invoiceNumber,
        entityId: invoiceId,
      }).catch(() => {});
      throw e;
    }

    if (pendingFactoringTx) {
      const previousFactoringTransactions = factoringTransactions;
      setFactoringTransactions(prev => [pendingFactoringTx!, ...prev]);
      try {
        await saveFactoringTransaction(tenantId || 'default', pendingFactoringTx);
      } catch (e) {
        setFactoringTransactions(previousFactoringTransactions);
        console.error('Failed to save factoring transaction after invoice commit:', e);
        throw e instanceof Error ? e : new Error('Failed to save factoring transaction');
      }
    }

    setInvoices(prev => [newInvoice, ...prev]);
    if (invoiceLoadIds.length > 0) {
      setLoads(nextLoads);

      // Also update associated PlannedLoads to 'invoiced' status (TruckingOffice workflow sync)
      invoiceLoadIds.forEach(loadId => {
        const load = loads.find(l => l.id === loadId);
        if (load) {
          const linkedPlannedLoad = findPlanForStatus(load, plannedLoads);
          if (linkedPlannedLoad) {
            updatePlannedLoad(linkedPlannedLoad.id, {
              status: 'invoiced',
              currentStep: 6,
            });
          }
        }
      });
    }

    // Trigger workflow for invoice created, then reconcile stale POD/invoice tasks
    try {
      await triggerInvoiceCreated(tenantId || 'default', newInvoice.id, {
        invoiceNumber: newInvoice.invoiceNumber,
        customerName: newInvoice.customerName,
        amount: newInvoice.amount,
        status: newInvoice.status,
        dueDate: newInvoice.dueDate,
        loadIds: newInvoice.loadIds,
      });
    } catch (error) {
      console.error('Error triggering workflow for invoice creation:', error);
    }
    syncTasks(nextLoads, [newInvoice, ...invoices]);
    return newInvoice;
  };

  const markLoadsFunded = async (
    items: Array<{ loadId: string; patch: Partial<Load> }>
  ): Promise<{ fundedIds: string[]; failed: Array<{ loadId: string; error: string }> }> => {
    const fundedIds: string[] = [];
    const failed: Array<{ loadId: string; error: string }> = [];
    if (items.length === 0) return { fundedIds, failed };

    const current = loadsRef.current;
    const patches: Array<{ id: string; updates: Record<string, unknown> }> = [];
    const applied: Array<{ id: string; patch: Partial<Load> }> = [];

    for (const item of items) {
      const load = current.find(l => l.id === item.loadId);
      if (!load) {
        failed.push({ loadId: item.loadId, error: 'Load not found' });
        continue;
      }
      if (load.factoringStatus === 'funded' || load.paymentReceived === true) {
        fundedIds.push(item.loadId); // already funded — treat as success
        continue;
      }
      if (load.factoringStatus === 'held' || load.factoringStatus === 'rejected') {
        failed.push({ loadId: item.loadId, error: 'Load is held/rejected' });
        continue;
      }
      const patch = { ...item.patch, updatedAt: nextLoadVersion(load.updatedAt) };
      patches.push({ id: item.loadId, updates: patch });
      applied.push({ id: item.loadId, patch });
    }

    if (patches.length > 0) {
      try {
        await batchPatchLoads(tenantId || 'default', patches);
        setLoads(prev =>
          prev.map(l => {
            const hit = applied.find(a => a.id === l.id);
            return hit ? { ...l, ...hit.patch } : l;
          })
        );
        fundedIds.push(...applied.map(a => a.id));
      } catch (err) {
        // Fall back to per-load patches so one bad doc doesn't block the rest
        for (const p of patches) {
          try {
            await firestoreUpdateDocument(tenantId || 'default', 'loads', p.id, p.updates);
            const hit = applied.find(a => a.id === p.id);
            if (hit) {
              setLoads(prev => prev.map(l => (l.id === p.id ? { ...l, ...hit.patch } : l)));
              fundedIds.push(p.id);
            }
          } catch (e2) {
            failed.push({
              loadId: p.id,
              error: e2 instanceof Error ? e2.message : 'Failed to fund load',
            });
          }
        }
      }
    }

    return { fundedIds: Array.from(new Set(fundedIds)), failed };
  };

  const updateInvoice = async (id: string, updates: Partial<Invoice>): Promise<boolean> => {
    guardClosedMonth(monthKeyOf(invoicesRef.current.find(i => i.id === id)?.date));
    if (updates.date) guardClosedMonth(monthKeyOf(updates.date));
    const currentInvoice = invoicesRef.current.find(i => i.id === id);
    if (currentInvoice && !canMutateInvoice(currentInvoice.status)) { alert('Paid invoices cannot be changed.'); return false; }
    const invoice = invoicesRef.current.find(inv => inv.id === id);
    if (!invoice) return false;

    const becomesPaid = updates.status === 'paid' && invoice.status !== 'paid';
    // Keep the date the money really came in (factor funding or payment date);
    // today only when no date was given.
    const paidAtForLoads = updates.paidAt || updates.factorFundedDate || invoice.paidAt || new Date().toISOString();
    let updatedInvoice: Invoice = { ...invoice, ...updates, updatedAt: new Date().toISOString() };

    invoicesRef.current = invoicesRef.current.map(inv => inv.id === id ? updatedInvoice : inv);
    setInvoices(prev => prev.map(inv => inv.id === id ? updatedInvoice : inv));
    try {
      // One transaction on the CURRENT saved invoice: an edit never wipes a payment someone
      // else just recorded, and when the invoice becomes paid its loads are saved paid in the
      // same step (Codex 08).
      const result = await commitInvoiceTransaction<Invoice, Load>({
        tenantId: tenantId || 'default',
        invoiceId: id,
        requireLoads: becomesPaid,
        compute: (fresh, invoiceLoads) => ({
          invoice: { ...fresh, ...updates, updatedAt: new Date().toISOString() },
          loadPatches: becomesPaid
            ? invoiceLoads.map(l => ({
                id: l.id,
                patch: { status: LoadStatus.Paid, paymentReceived: true, paymentReceivedDate: paidDateOnly(paidAtForLoads) },
              }))
            : [],
        }),
      });
      updatedInvoice = result.invoice;
      invoicesRef.current = invoicesRef.current.map(inv => inv.id === id ? updatedInvoice : inv);
      setInvoices(prev => prev.map(inv => inv.id === id ? updatedInvoice : inv));
    } catch (e) {
      invoicesRef.current = invoicesRef.current.map(inv => inv.id === id ? invoice : inv);
      setInvoices(prev => prev.map(inv => inv.id === id ? invoice : inv));
      console.error('Failed to save invoice:', e);
      alert('Failed to save invoice: ' + (e instanceof Error ? e.message : 'Unknown error'));
      return false;
    }

    // TruckingOffice Step 7: When invoice marked as paid, update Load and PlannedLoad status
    if (updates.status === 'paid' && invoice.status !== 'paid') {
      const paidAt = paidAtForLoads;
      const invoiceLoadIds = invoice.loadIds || (invoice.loadId ? [invoice.loadId] : []);

      // Update Loads to 'paid' status
      if (invoiceLoadIds.length > 0) {
        setLoads(prev => prev.map(load => {
          if (invoiceLoadIds.includes(load.id)) {
            return { ...load, status: LoadStatus.Paid, paymentReceived: true, paymentReceivedDate: paidDateOnly(paidAt) };
          }
          return load;
        }));

        // Also update PlannedLoads to 'paid' status (TruckingOffice Step 7)
        invoiceLoadIds.forEach(loadId => {
          const load = loads.find(l => l.id === loadId);
          if (load) {
            const linkedPlannedLoad = findPlanForStatus(load, plannedLoads);
            if (linkedPlannedLoad) {
              updatePlannedLoad(linkedPlannedLoad.id, {
                status: 'paid',
                currentStep: 7,
              });
            }
          }
        });
      }
    }
    return true;
  };

  /**
   * Atomically record an invoice payment and update linked load payment fields.
   */
  const recordInvoicePayment = async (
    invoiceId: string,
    payment: Omit<Payment, 'id' | 'invoiceId' | 'createdAt'>
  ): Promise<Invoice> => {
    if (!invoicesRef.current.find(inv => inv.id === invoiceId)) throw new Error('Invoice not found');
    // One transaction on the CURRENT saved invoice and loads: a payment recorded at the same
    // time by someone else is kept, and invoice and loads are saved together (Codex 08).
    const result = await commitInvoiceTransaction<Invoice, Load>({
      tenantId: tenantId || 'default',
      invoiceId,
      compute: (invoice, invoiceLoads) => {
        const { invoice: withPayment } = addPaymentToInvoice(invoice, payment);
        const updated: Invoice = {
          ...withPayment,
          ...(payment.method ? { paymentMethod: payment.method } : {}),
          ...(payment.reference ? { paymentReference: payment.reference } : {}),
        };
        const allocations = allocatePaymentAcrossLoads(
          invoice.amount || 0,
          updated.paidAmount || 0,
          invoiceLoads.map(load => ({ loadId: load.id, revenue: getLoadRevenue(load) }))
        );
        const isPaidInFull = updated.status === 'paid';
        const paidAt = updated.paidAt || payment.date || new Date().toISOString();
        return {
          invoice: updated,
          loadPatches: invoiceLoads.map(load => {
            const alloc = allocations.find(a => a.loadId === load.id);
            return {
              id: load.id,
              patch: {
                paymentAmount: alloc?.paymentAmount ?? load.paymentAmount,
                paymentReceived: isPaidInFull,
                ...(isPaidInFull ? { paymentReceivedDate: paidAt, status: LoadStatus.Paid } : {}),
              },
            };
          }),
        };
      },
    });
    const updated = result.invoice;
    invoicesRef.current = invoicesRef.current.map(inv => (inv.id === invoiceId ? updated : inv));
    setInvoices(prev => prev.map(inv => (inv.id === invoiceId ? updated : inv)));
    const fresh = new Map(result.loads.map(l => [l.id, l]));
    if (fresh.size > 0) setLoads(prev => prev.map(l => fresh.get(l.id) ? { ...l, ...fresh.get(l.id)! } : l));
    return updated;
  };

  const deleteInvoice = (id: string, force: boolean = false) => {
    if (closedMonthBlocks(monthKeyOf(invoices.find(i => i.id === id)?.date))) return;
    const targetInvoice = invoices.find(i => i.id === id);
    if (targetInvoice && !canMutateInvoice(targetInvoice.status)) { alert('Paid invoices cannot be changed.'); return; }
    const invoice = invoices.find(inv => inv.id === id);
    if (!invoice) return;

    // Check if invoice is paid - warn but allow with confirmation
    if (!force && invoice.status === 'paid') {
      const message =
        `Invoice ${invoice.invoiceNumber} is marked as PAID.\n\n` +
        'Deleting paid invoices may affect your accounting records.\n' +
        'Consider creating a credit memo instead.\n\n' +
        'Are you sure you want to delete this paid invoice?';

      if (!window.confirm(message)) {
        return; // User cancelled
      }
    }

    // Proceed with deletion and unlock/unlink loads atomically
    const tid = tenantId || 'default';
    const linkedIds = Array.from(new Set<string>([
      ...(invoice.loadId ? [invoice.loadId] : []),
      ...(invoice.loadIds || []),
      ...loads.filter(l => l.invoiceId === id).map(l => l.id),
    ]));

    const restoredStatusByLoadId: Record<string, string> = {};
    const nextLoads = loads.map(load => {
      const isLinked = load.invoiceId === id || linkedIds.includes(load.id);
      if (!isLinked) return load;

      const restoredStatus =
        load.status === LoadStatus.Invoiced || load.status === LoadStatus.Paid
          ? LoadStatus.Delivered
          : load.status;
      restoredStatusByLoadId[load.id] = restoredStatus;

      return {
        ...load,
        invoiceId: undefined,
        invoiceNumber: undefined,
        invoicedAt: undefined,
        isLocked: false,
        lockedAt: undefined,
        paymentReceived: false,
        paymentReceivedDate: undefined,
        paymentAmount: undefined,
        status: restoredStatus,
      };
    });

    const factoringTxIds = factoringTransactions
      .filter(t => t.invoiceId === id)
      .map(t => t.id);

    void deleteInvoiceWithUnlink({
      tenantId: tid,
      invoiceId: id,
      loadIds: linkedIds,
      restoredStatusByLoadId,
      factoringTransactionIds: factoringTxIds,
    }).catch(e => {
      console.error('Failed atomic invoice delete; falling back', e);
      firestoreDeleteInvoice(tid, id).catch(() => {});
      factoringTxIds.forEach(txId => {
        firestoreDeleteFactoringTransaction(tid, txId).catch(() => {});
      });
      linkedIds.forEach(loadId => {
        clearLoadInvoiceLinks(tid, loadId, restoredStatusByLoadId[loadId]).catch(() => {});
      });
    });

    setLoads(nextLoads);
    setInvoices(prev => prev.filter(inv => inv.id !== id));
    if (factoringTxIds.length > 0) {
      setFactoringTransactions(prev => prev.filter(t => t.invoiceId !== id));
    }
    if (invoice.invoiceNumber) {
      releaseUniqueKey({
        tenantId: tid,
        kind: 'invoiceNumber',
        value: invoice.invoiceNumber,
        entityId: id,
      }).catch(() => {});
    }
  };

  const addSettlement = async (
    input: Omit<Settlement, 'id'>,
    options?: { linkLoadIds?: string[]; linkAs?: 'driver' | 'dispatcher'; recoveredExpenseIds?: string[] }
  ): Promise<string> => {
    guardClosedMonth(settlementMonthKey(input));
    const settlementId = generateRecordId();
    let settlementNumber =
      input.settlementNumber || `ST-${new Date().getFullYear()}-${settlements.length + 1001}`;
    // Settlement numbers are never reused: a deleted settlement keeps its number,
    // so a taken generated number (PREFIX-YEAR-N) moves on to the next one.
    for (let attempt = 0; ; attempt++) {
      try {
        await claimUniqueKey({
          tenantId: tenantId || 'default',
          kind: 'settlementNumber',
          value: settlementNumber,
          entityId: settlementId,
        });
        break;
      } catch (err) {
        const next = nextFreeSettlementNumber(settlementNumber);
        if (!next || attempt >= 50 || !/already exists/i.test(String((err as Error)?.message))) throw err;
        settlementNumber = next;
      }
    }
    const payeeEmployee = employees.find(e => e.id === (input.driverId || input.dispatcherId || input.payeeId));
    const newSettlement: Settlement = {
      ...input,
      userId: input.userId || payeeEmployee?.linkedUserId,
      id: settlementId,
      settlementNumber,
      createdAt: input.createdAt || new Date().toISOString(),
    };

    const requestedLinkIds = options?.linkLoadIds || input.loadIds || [];
    const linkAs = options?.linkAs || (input.type === 'dispatcher' ? 'dispatcher' : 'driver');

    // Re-read eligibility from current state (blocks concurrent double-settle races in-tab)
    const eligibleLinkIds = requestedLinkIds.filter(loadId => {
      const load = loads.find(l => l.id === loadId);
      if (!load) return false;
      if (linkAs === 'dispatcher') {
        if (load.dispatcherSettlementId) return false;
        // Do not permanently lock $0 commission loads as settled
        const line = (input.loads || []).find(l => l.loadId === loadId);
        const pay = Number(line?.basePay ?? line?.dispatchFee ?? 0);
        if (!(pay > 0)) return false;
        return true;
      }
      return !load.settlementId;
    });

    if (requestedLinkIds.length > 0 && eligibleLinkIds.length === 0) {
      await releaseUniqueKey({
        tenantId: tenantId || 'default',
        kind: 'settlementNumber',
        value: settlementNumber,
        entityId: settlementId,
      }).catch(() => {});
      throw new Error('Selected loads are no longer eligible for settlement (already settled or $0 commission).');
    }

    const linkLoadIds = eligibleLinkIds;
    const settlementToSave: Settlement = {
      ...newSettlement,
      loadIds: linkLoadIds.length > 0 ? linkLoadIds : newSettlement.loadIds,
      loads: (newSettlement.loads || []).filter(
        l => !linkLoadIds.length || linkLoadIds.includes(l.loadId)
      ),
    };

    const linkedLoadDocs: ReturnType<typeof changedLoadFields>[] = [];

    const nextLoads =
      linkLoadIds.length > 0
        ? loads.map(load => {
            if (!linkLoadIds.includes(load.id)) return load;
            const patch =
              linkAs === 'dispatcher'
                ? {
                    dispatcherSettlementId: settlementId,
                    dispatcherSettlementNumber: settlementNumber,
                  }
                : {
                    settlementId,
                    settlementNumber,
                  };
            const linked = { ...load, ...patch, updatedAt: nextLoadVersion(load.updatedAt) };
            linkedLoadDocs.push(changedLoadFields(load, linked));
            return linked;
          })
        : loads;

    const recoveredIds = options?.recoveredExpenseIds || (settlementToSave.recoveredExpenses || []).map(r => r.expenseId);
    let newLoadVersions: Record<string, string> = {};
    try {
      // One transaction: re-reads every load, expense and carried balance and refuses if
      // another settlement already claimed one (two people clicking Generate at once).
      newLoadVersions = (await commitSettlementTransaction({
        tenantId: tenantId || 'default',
        mode: 'create',
        settlement: settlementToSave as unknown as { id: string; settlementNumber?: string } & Record<string, unknown>,
        linkAs,
        loadIds: linkLoadIds,
        expenseIds: recoveredIds,
        carrySourceIds: settlementToSave.carriedFromSettlementIds || [],
        // Pay was worked out from these loads as this page has them.
        loadVersions: Object.fromEntries(linkLoadIds.map(id => [id, loads.find(l => l.id === id)?.updatedAt])),
      })) || {};
    } catch (e) {
      await releaseUniqueKey({
        tenantId: tenantId || 'default',
        kind: 'settlementNumber',
        value: settlementNumber,
        entityId: settlementId,
      }).catch(() => {});
      throw e;
    }

    setSettlements(prev => [settlementToSave, ...prev]);
    if (linkLoadIds.length > 0) setLoads(nextLoads.map(l => newLoadVersions[l.id] ? { ...l, updatedAt: newLoadVersions[l.id] } : l));
    if (recoveredIds.length > 0) {
      setExpenses(prev => prev.map(exp => recoveredIds.includes(exp.id) ? { ...exp, settlementId: settlementToSave.id } : exp));
    }
    void linkedLoadDocs;
    return settlementToSave.id;
  };

  const updateSettlement = (id: string, updates: Partial<Settlement>) => {
    if (closedMonthBlocks(settlementMonthKey(settlements.find(x => x.id === id) || {}))) return;
    if (updates.periodEnd && closedMonthBlocks(settlementMonthKey({ periodEnd: updates.periodEnd }))) return;
    const settlement = settlements.find(s => s.id === id);
    if (settlement) {
      try { assertSettlementMutable(settlement.status); } catch (error) {
        alert('Processed or paid settlements cannot be changed.');
        return;
      }
    }
    const updatedSettlement = settlement ? { ...settlement, ...updates, updatedAt: new Date().toISOString() } : null;

    setSettlements(prev => prev.map(s => s.id === id ? updatedSettlement! : s));
    if (updatedSettlement) {
      saveSettlement(tenantId || 'default', updatedSettlement).catch(e => { console.error('Failed to save settlement:', e); alert('Failed to save settlement: ' + (e instanceof Error ? e.message : 'Unknown error')); });
    }
  };

  const markSettlementPaid = (id: string) => {
    const settlement = settlements.find(s => s.id === id);
    if (!settlement) return;
    if (!canMarkSettlementPaid(settlement.status)) {
      alert('Only processed settlements can be marked paid.');
      return;
    }
    // Do not replay a stale monetary snapshot when acknowledging payment.
    const paidAt = new Date().toISOString();
    const payment = { status: 'paid' as const, paidAt, updatedAt: paidAt };
    void firestoreUpdateDocument(tenantId || 'default', 'settlements', id, payment)
      .then(() => setSettlements(prev => prev.map(s => s.id === id ? { ...s, ...payment } : s)))
      .catch(() => alert('Could not mark this settlement paid. Refresh to check its status.'));
  };

  const addLoadsToSettlement = async (settlementId: string, newLoadIds: string[]): Promise<void> => {
    const settlement = settlements.find(s => s.id === settlementId);
    if (!settlement) throw new Error('Settlement not found.');
    assertSettlementMutable(settlement.status);
    const driver = settlement.type === 'driver' ? employees.find(e => e.id === settlement.driverId) as Driver | undefined : undefined;
    const dispatcher = settlement.type === 'dispatcher' ? employees.find(e => e.id === (settlement.dispatcherId || settlement.payeeId)) : undefined;
    const plan = buildAddLoadsPlan({
      settlement, settlements, allLoads: loads, addedLoadIds: newLoadIds,
      driver, dispatcher: dispatcher as never, expenses,
    });
    if (!plan.ok || !plan.updatedSettlement) throw new Error(plan.reason || 'Unable to add loads.');
    if (plan.confirmation && !window.confirm(plan.confirmation)) {
      throw Object.assign(new Error('Settlement unchanged.'), { userNotified: true });
    }
    const addedLoadIds = (plan.linkFields || []).map(l => l.loadId);
    const addedExpenseIds = plan.recoveredExpenseIds || [];
    const before = new Set(settlement.carriedFromSettlementIds || []);
    const newCarryIds = (plan.updatedSettlement.carriedFromSettlementIds || []).filter(id => !before.has(id));
    // One transaction: the updated settlement, the new load links and the expenses taken back.
    const appendedVersions = await commitSettlementTransaction({
      tenantId: tenantId || 'default',
      mode: 'append',
      settlement: plan.updatedSettlement as unknown as { id: string; settlementNumber?: string } & Record<string, unknown>,
      linkAs: settlement.type === 'dispatcher' ? 'dispatcher' : 'driver',
      loadIds: addedLoadIds,
      expenseIds: addedExpenseIds,
      carrySourceIds: newCarryIds,
      loadVersions: Object.fromEntries(addedLoadIds.map(id => [id, loads.find(l => l.id === id)?.updatedAt])),
    });
    const linkPatch = settlement.type === 'dispatcher'
      ? { dispatcherSettlementId: settlementId, dispatcherSettlementNumber: settlement.settlementNumber }
      : { settlementId, settlementNumber: settlement.settlementNumber };
    setLoads(prev => prev.map(l => addedLoadIds.includes(l.id) ? { ...l, ...linkPatch, updatedAt: appendedVersions?.[l.id] || l.updatedAt } : l));
    setExpenses(prev => prev.map(exp => addedExpenseIds.includes(exp.id) ? { ...exp, settlementId } : exp));
    setSettlements(prev => prev.map(s => s.id === settlementId ? plan.updatedSettlement! : s));
  };

  const deleteSettlement = (id: string, force: boolean = false) => {
    if (closedMonthBlocks(settlementMonthKey(settlements.find(x => x.id === id) || {}))) return;
    const settlement = settlements.find(s => s.id === id);
    if (!settlement) return;
    try { assertSettlementMutable(settlement.status); } catch (error) {
      alert('Processed or paid settlements cannot be changed.');
      return;
    }

    // Check if settlement is linked to loads that are invoiced
    const linkedLoadIds = [
      ...(settlement.loadId ? [settlement.loadId] : []),
      ...(settlement.loadIds || [])
    ];

    const linkedInvoicedLoads = loads.filter(load =>
      linkedLoadIds.includes(load.id) && load.invoiceId
    );

    // Warn if linked to invoiced loads, but allow with confirmation
    if (!force && linkedInvoicedLoads.length > 0) {
      const invoiceList = linkedInvoicedLoads
        .map(load => load.invoiceNumber)
        .filter(Boolean)
        .join(', ');

      const message =
        `Settlement ${settlement.settlementNumber || id} contains loads linked to invoices:\n` +
        `- Invoice Numbers: ${invoiceList}\n\n` +
        'Deleting this settlement will unlink it from these loads.\n' +
        'Are you sure you want to delete this settlement?';

      if (!window.confirm(message)) {
        return; // User cancelled
      }
    }

    // Proceed with atomic deletion + unlink
    const tid = tenantId || 'default';
    const loadClears: Array<{
      loadId: string;
      fields: Array<'settlementId' | 'settlementNumber' | 'dispatcherSettlementId' | 'dispatcherSettlementNumber'>;
    }> = [];

    for (const load of loads) {
      const fields: (typeof loadClears)[number]['fields'] = [];
      if (load.settlementId === id) fields.push('settlementId', 'settlementNumber');
      if (load.dispatcherSettlementId === id) fields.push('dispatcherSettlementId', 'dispatcherSettlementNumber');
      if (fields.length) loadClears.push({ loadId: load.id, fields });
    }

    // The rules permit releasing expenses only together with the pending parent.
    // Never retry a refused batch as separate writes.
    const expenseIds = recoveredExpenseIds(settlement);
    // Carried balances this settlement deducted are released in the same save.
    const carrySourceIds = settlement.carriedFromSettlementIds || [];
    void deleteSettlementWithUnlink({ tenantId: tid, settlementId: id, loadClears, expenseIds, carrySourceIds }).then(() => {
      setExpenses(prev => prev.map(exp =>
        expenseIds.includes(exp.id) && exp.settlementId === id ? { ...exp, settlementId: undefined } : exp
      ));
      setSettlements(prev => prev.filter(s => s.id !== id));
      setLoads(prev => prev.map(load => {
        let next = load;
        if (load.settlementId === id) next = { ...next, settlementId: undefined, settlementNumber: undefined };
        if (load.dispatcherSettlementId === id) next = { ...next, dispatcherSettlementId: undefined, dispatcherSettlementNumber: undefined };
        return next;
      }));
    }).catch(() => alert('Could not remove the pending settlement. Refresh to check its status.'));
    // The settlement number stays claimed so it is never given to a new settlement.
  };

  const addExpense = async (input: NewExpenseInput): Promise<void> => {
    guardClosedMonth(monthKeyOf(input.date));
    const amountCheck = validateNonNegative(input.amount, 'Expense amount');
    if (!amountCheck.ok) throw new Error(amountCheck.error);
    const newExpense: Expense = {
      ...input,
      type: (input.type || 'other') as Expense['type'],
      status: (input.status || 'pending') as Expense['status'],
      category: input.category || input.type || 'other',
      description: input.description || '',
      amount: Number(input.amount) || 0,
      date: input.date || defaultExpenseDate(),
      id: generateRecordId(),
      createdAt: new Date().toISOString(),
    };

    for (const key of ['driverId', 'driverName', 'truckId', 'truckNumber'] as const) {
      const record = newExpense as unknown as Record<string, unknown>;
      if (record[key] == null) {
        delete record[key];
      }
    }

    if (newExpense.importKey) {
      const saved = await importExpenseOnce(tenantId, newExpense);
      setExpenses(prev => [saved, ...prev.filter(e => e.id !== saved.id)]);
      return;
    }
    const previous = expenses;
    setExpenses(prev => [newExpense, ...prev]);
    try {
      await saveExpense(tenantId || 'default', newExpense);
    } catch (e) {
      setExpenses(previous);
      console.error('Failed to save expense:', e);
      alert('Failed to save expense: ' + (e instanceof Error ? e.message : 'Unknown error'));
      throw e instanceof Error ? e : new Error('Failed to save expense');
    }
  };

  const updateExpense = async (
    id: string,
    updates: Partial<Expense> & {
      driverId?: string | null;
      driverName?: string | null;
      truckId?: string | null;
      truckNumber?: string | null;
    }
  ): Promise<void> => {
    const expense = expenses.find(e => e.id === id);
    if (!expense) {
      throw new Error('Expense not found');
    }
    // Generate and append must only claim the expense. A full save would
    // backfill missing fields or overwrite another user's latest changes.
    if (updates.settlementId && Object.keys(updates).length === 1) {
      await firestoreUpdateDocument(tenantId || 'default', 'expenses', id, { settlementId: updates.settlementId });
      setExpenses(prev => prev.map(e => e.id === id ? { ...e, settlementId: updates.settlementId } : e));
      return;
    }

    // Linking to a settlement, notes and receipts stay allowed in a closed month.
    if (expenseUpdateIsLocked(updates as Record<string, unknown>)) {
      guardClosedMonth(monthKeyOf(expense.date));
      if (updates.date) guardClosedMonth(monthKeyOf(updates.date));
    }

    const clearFields: Array<'driverId' | 'driverName' | 'truckId' | 'truckNumber'> = [];
    const merged: Expense = { ...expense, updatedAt: new Date().toISOString() };
    const mergedRecord = merged as unknown as Record<string, unknown>;

    for (const key of ['driverId', 'driverName', 'truckId', 'truckNumber'] as const) {
      if (key in updates) {
        const val = updates[key];
        if (val == null || val === '') {
          delete mergedRecord[key];
          clearFields.push(key);
        } else {
          mergedRecord[key] = val;
        }
      }
    }

    Object.assign(merged, updates);

    if (updates.type != null && updates.category == null) {
      merged.category = updates.type;
    }
    merged.type = (merged.type || 'other') as Expense['type'];
    merged.status = (merged.status || 'pending') as Expense['status'];
    if (!merged.category) merged.category = merged.type;

    const previous = expenses;
    setExpenses(prev => prev.map(e => e.id === id ? merged : e));
    try {
      await saveExpense(tenantId || 'default', merged);
      if (clearFields.length > 0) {
        await clearExpenseFields(tenantId || 'default', id, clearFields);
      }
    } catch (e) {
      setExpenses(previous);
      console.error('Failed to save expense:', e);
      alert('Failed to save expense: ' + (e instanceof Error ? e.message : 'Unknown error'));
      throw e instanceof Error ? e : new Error('Failed to save expense');
    }
  };

  const deleteExpense = async (id: string) => {
    guardClosedMonth(monthKeyOf(expenses.find(e => e.id === id)?.date));
    const previous = expenses;
    setExpenses(prev => prev.filter(expense => expense.id !== id));
    try {
      await firestoreDeleteExpense(tenantId || 'default', id);
    } catch (e) {
      setExpenses(previous);
      console.error('Failed to delete expense:', e);
      alert('Failed to delete expense: ' + (e instanceof Error ? e.message : 'Unknown error'));
      throw e instanceof Error
        ? e
        : new Error('Failed to delete expense. Admin permission may be required.');
    }
  };

  const addFactoringCompany = (input: NewFactoringCompanyInput) => {
    const nameKey = (input.name || '').trim().toLowerCase();
    if (!nameKey) {
      throw new Error('Factoring company name is required.');
    }
    const dup = factoringCompanies.find(c => (c.name || '').trim().toLowerCase() === nameKey);
    if (dup) {
      throw new Error(`Factoring company "${input.name.trim()}" already exists. Use a unique name.`);
    }

    const aliases = (input as any).aliases || [];
    const searchKey = generateSearchKey(input.name, aliases);
    const prefixes = generatePrefixes(searchKey);

    const newCompany: FactoringCompany = {
      ...input,
      id: generateRecordId(),
      searchKey,
      prefixes,
      aliases: aliases.length > 0 ? aliases : undefined,
      createdAt: new Date().toISOString(),
    };
    setFactoringCompanies(prev => [newCompany, ...prev]);
    saveFactoringCompany(tenantId || 'default', newCompany).catch(e => console.error('Failed to save factoring company:', e));
  };

  const updateFactoringCompany = (id: string, updates: Partial<FactoringCompany>) => {
    if (updates.name != null) {
      const nameKey = updates.name.trim().toLowerCase();
      const dup = factoringCompanies.find(
        c => c.id !== id && (c.name || '').trim().toLowerCase() === nameKey
      );
      if (dup) {
        throw new Error(`Factoring company "${updates.name.trim()}" already exists. Use a unique name.`);
      }
    }

    const company = factoringCompanies.find(c => c.id === id);
    const updatedCompany = company ? { ...company, ...updates, updatedAt: new Date().toISOString() } : null;

    setFactoringCompanies(prev => prev.map(c => c.id === id ? updatedCompany! : c));
    if (updatedCompany) {
      saveFactoringCompany(tenantId || 'default', updatedCompany).catch(e => console.error('Failed to save factoring company:', e));
    }
  };

  const deleteFactoringCompany = (id: string) => {
    const company = factoringCompanies.find(c => c.id === id);
    if (!company) return;

    // Check for linked loads
    const linkedLoads = loads.filter(load => load.factoringCompanyId === id);

    if (linkedLoads.length > 0) {
      const message =
        `${company.name} is used in ${linkedLoads.length} load(s).\n\n` +
        'Deleting will unlink this factoring company from these loads.\n' +
        'Continue?';

      if (!window.confirm(message)) {
        return;
      }

      // Unlink from loads
      setLoads(prev => prev.map(load =>
        load.factoringCompanyId === id
          ? { ...load, factoringCompanyId: undefined, factoringCompanyName: undefined }
          : load
      ));
    }

    setFactoringCompanies(prev => prev.filter(company => company.id !== id));
    firestoreDeleteFactoringCompany(tenantId || 'default', id).catch(e => console.error('Failed to delete factoring company:', e));
  };

  const addFactoringTransaction = async (
    input: NewFactoringTransactionInput
  ): Promise<string> => {
    const id = input.invoiceId ? `ftx_${input.invoiceId}` : generateRecordId();
    const tx: FactoringTransaction = {
      ...input,
      id,
      createdAt: new Date().toISOString(),
    };
    const previous = factoringTransactions;
    setFactoringTransactions(prev => [
      tx,
      ...prev.filter(existing => existing.id !== id),
    ]);
    try {
      await saveFactoringTransaction(tenantId || 'default', tx);
    } catch (e) {
      setFactoringTransactions(previous);
      console.error('Failed to save factoring transaction:', e);
      throw e instanceof Error ? e : new Error('Failed to save factoring transaction');
    }
    return id;
  };

  const updateFactoringTransaction = async (
    id: string,
    updates: Partial<FactoringTransaction>
  ): Promise<void> => {
    const existing = factoringTransactions.find(t => t.id === id);
    if (!existing) return;
    const updated = { ...existing, ...updates, updatedAt: new Date().toISOString() };
    const previous = factoringTransactions;
    setFactoringTransactions(prev => prev.map(t => t.id === id ? updated : t));
    try {
      await saveFactoringTransaction(tenantId || 'default', updated);
    } catch (e) {
      setFactoringTransactions(previous);
      console.error('Failed to save factoring transaction:', e);
      throw e instanceof Error ? e : new Error('Failed to save factoring transaction');
    }

    // Keep linked invoice funding fields in sync, but never touch a paid invoice
    if (updated.invoiceId) {
      const invoice = invoicesRef.current.find(i => i.id === updated.invoiceId);
      const patch = buildInvoiceSyncFromFactoringTx(invoice, updated);
      if (patch) updateInvoice(updated.invoiceId, patch);
    }
  };

  const deleteFactoringTransaction = (id: string) => {
    setFactoringTransactions(prev => prev.filter(t => t.id !== id));
    firestoreDeleteFactoringTransaction(tenantId || 'default', id).catch(e => console.error('Failed to delete factoring transaction:', e));
  };

  // Auto-generate due monthly insurance expenses (current month only; idempotent across tabs)
  useEffect(() => {
    if (!isDataLoaded || !tenantId || trucks.length === 0) return;

    const driverList = employees.filter(
      e => e.employeeType === 'driver' || e.employeeType === 'owner_operator'
    ) as Driver[];
    const due = buildDueInsuranceExpenses(trucks, expenses, driverList);
    if (due.length === 0) return;

    let cancelled = false;

    (async () => {
      for (const exp of due) {
        if (cancelled) return;
        if (!exp.recurrenceKey) continue;
        if (expenses.some(e => e.recurrenceKey === exp.recurrenceKey)) continue;

        const newExpense: Expense = {
          ...exp,
          id: generateRecordId(),
          createdAt: new Date().toISOString(),
        };

        try {
          await claimUniqueKey({
            tenantId,
            kind: 'expenseRecurrenceKey',
            value: exp.recurrenceKey,
            entityId: newExpense.id,
          });
        } catch {
          continue;
        }

        if (cancelled) {
          releaseUniqueKey({
            tenantId,
            kind: 'expenseRecurrenceKey',
            value: exp.recurrenceKey,
            entityId: newExpense.id,
          }).catch(() => {});
          return;
        }

        setExpenses(prev => {
          if (prev.some(e => e.recurrenceKey === newExpense.recurrenceKey)) return prev;
          return [newExpense, ...prev];
        });

        try {
          await saveExpense(tenantId, newExpense);
        } catch (err) {
          setExpenses(prev => prev.filter(e => e.id !== newExpense.id));
          releaseUniqueKey({
            tenantId,
            kind: 'expenseRecurrenceKey',
            value: exp.recurrenceKey,
            entityId: newExpense.id,
          }).catch(() => {});
          console.error('Failed to save insurance expense:', err);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isDataLoaded, tenantId, trucks, expenses, employees]);

  // Broker functions
  const addBroker = async (input: NewBrokerInput): Promise<void> => {
    const searchKey = generateSearchKey(input.name, input.aliases || []);
    const prefixes = generatePrefixes(searchKey);

    const newBroker: Broker = {
      ...input,
      id: generateRecordId(),
      searchKey,
      prefixes,
      createdAt: new Date().toISOString(),
    };
    const previous = brokers;
    setBrokers(prev => [newBroker, ...prev]);
    try {
      await saveBroker(tenantId || 'default', newBroker);
    } catch (e) {
      setBrokers(previous);
      console.error('Failed to save broker:', e);
      throw e instanceof Error ? e : new Error('Failed to save broker');
    }
  };

  const updateBroker = (id: string, updates: Partial<Broker>) => {
    let updatedBroker: Broker | null = null;

    setBrokers(prev => prev.map(broker => {
      if (broker.id === id) {
        const updated = { ...broker, ...updates, updatedAt: new Date().toISOString() };
        // Recalculate searchKey and prefixes if name or aliases changed
        if (updates.name || updates.aliases) {
          updated.searchKey = generateSearchKey(updated.name, updated.aliases || []);
          updated.prefixes = generatePrefixes(updated.searchKey);
        }
        updatedBroker = updated;
        return updated;
      }
      return broker;
    }));

    if (updatedBroker) {
      saveBroker(tenantId || 'default', updatedBroker).catch(e => console.error('Failed to save broker:', e));
    }
  };

  const deleteBroker = async (id: string) => {
    const broker = brokers.find(b => b.id === id);
    if (!broker) return;
    const reason = brokerDeleteBlockReason(broker, loads);
    if (reason) {
      if (window.confirm(`${reason}\n\nMark this broker inactive instead?`)) updateBroker(id, { isActive: false });
      return;
    }
    if (!window.confirm(`Permanently delete ${broker.name}?`)) return;
    await deleteThenUpdate(
      () => firestoreDeleteBroker(tenantId || 'default', id),
      () => setBrokers(prev => prev.filter(b => b.id !== id)),
      (e) => alert('Failed to delete broker: ' + (e instanceof Error ? e.message : 'Unknown error'))
    );
  };

  const addCustomer = (input: NewCustomerInput) => {
    if (isDuplicateCustomer(input, customers)) { alert(CUSTOMER_DUPLICATE_MESSAGE); return; }
    const searchKey = generateSearchKey(input.name, input.aliases || []);
    const prefixes = generatePrefixes(searchKey);

    const newCustomer: CustomerEntity = {
      ...input,
      id: generateRecordId(),
      searchKey,
      prefixes,
      isActive: input.isActive !== false,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    setCustomers(prev => [newCustomer, ...prev]);
    saveCustomer(tenantId || 'default', newCustomer).catch(e => { console.error('Failed to save customer:', e); alert('Failed to save customer: ' + (e instanceof Error ? e.message : 'Unknown error')); });
  };

  const updateCustomer = (id: string, updates: Partial<CustomerEntity>) => {
    const current = customers.find(c => c.id === id);
    if (!current) return;
    try { assertCurrentVersion(current.updatedAt, updates.updatedAt); } catch (error) { alert((error as Error).message); return; }
    if (isDuplicateCustomer({ ...current, ...updates, id }, customers)) { alert(CUSTOMER_DUPLICATE_MESSAGE); return; }
    let updatedCustomer: CustomerEntity | null = null;

    setCustomers(prev => prev.map(customer => {
      if (customer.id === id) {
        const updated = { ...customer, ...updates, updatedAt: new Date().toISOString() };
        // Recalculate searchKey and prefixes if name or aliases changed
        if (updates.name || updates.aliases) {
          updated.searchKey = generateSearchKey(updated.name, updated.aliases || []);
          updated.prefixes = generatePrefixes(updated.searchKey);
        }
        updatedCustomer = updated;
        return updated;
      }
      return customer;
    }));

    if (updatedCustomer) {
      saveCustomer(tenantId || 'default', updatedCustomer).catch(e => { console.error('Failed to update customer:', e); alert('Failed to update customer: ' + (e instanceof Error ? e.message : 'Unknown error')); });
    }
  };

  const deleteCustomer = (id: string) => {
    const customer = customers.find(c => c.id === id);
    if (!customer) return;
    const reason = customerDeleteBlockReason(customer, loads, invoices);
    if (reason) {
      if (window.confirm(`${reason}\n\nMark this customer inactive instead?`)) updateCustomer(id, { isActive: false });
      return;
    }
    if (!window.confirm(`Permanently delete ${customer.name}?`)) return;
    setCustomers(prev => prev.filter(c => c.id !== id));
    firestoreDeleteCustomer(tenantId || 'default', id).catch(e => alert('Failed to delete customer: ' + (e instanceof Error ? e.message : 'Unknown error')));
  };

  // ============================================================================
  // Planned Load functions
  // ============================================================================

  const addPlannedLoad = async (input: NewPlannedLoadInput): Promise<string> => {
    // Await Firestore write before treating the load as saved.
    // Optimistic UI is applied only after persistence succeeds.
    const persisted = await createPlannedLoadPersisted({
      tenantId: tenantId || 'default',
      input,
      actorUid: authUser?.uid || 'system',
      save: savePlannedLoad,
    });

    setPlannedLoads(prev => [persisted, ...prev]);
    logger.info('[TMSContext] Planned load created', {
      id: persisted.id,
      systemLoadNumber: persisted.systemLoadNumber,
    });
    return persisted.id;
  };

  const updatePlannedLoad = async (id: string, updates: Partial<PlannedLoad>): Promise<void> => {
    const existingPlannedLoad = plannedLoads.find(pl => pl.id === id);
    if (!existingPlannedLoad) {
      throw new Error('plannedLoad not found');
    }

    const previous = existingPlannedLoad;
    // Optimistic update only after we know validation will run in the helper;
    // roll back if persistence fails.
    const optimistic: PlannedLoad = {
      ...existingPlannedLoad,
      ...updates,
      id: existingPlannedLoad.id,
      updatedAt: new Date().toISOString(),
    };
    setPlannedLoads(prev => prev.map(pl => (pl.id === id ? optimistic : pl)));

    try {
      const persisted = await updatePlannedLoadPersisted({
        tenantId: tenantId || 'default',
        existing: existingPlannedLoad,
        updates,
        save: savePlannedLoad,
        partialUpdate: (tid, docId, patch) =>
          firestoreUpdateDocument(tid, 'plannedLoads', docId, patch),
      });
      setPlannedLoads(prev => prev.map(pl => (pl.id === id ? persisted : pl)));
    } catch (e) {
      setPlannedLoads(prev => prev.map(pl => (pl.id === id ? previous : pl)));
      throw e instanceof Error ? e : new Error('Failed to update planned load');
    }
  };

  const deletePlannedLoad = async (id: string): Promise<void> => {
    const plannedLoad = plannedLoads.find(pl => pl.id === id);
    if (!plannedLoad) {
      throw new Error('plannedLoad not found');
    }

    if (plannedLoad.status !== 'planned') {
      throw new Error('Cannot delete a planned load that has already been dispatched.');
    }

    if (!window.confirm(`Are you sure you want to delete planned load ${plannedLoad.customLoadNumber || plannedLoad.systemLoadNumber}?`)) {
      return;
    }

    const previous = plannedLoads;
    setPlannedLoads(prev => prev.filter(pl => pl.id !== id));
    try {
      await deletePlannedLoadPersisted({
        tenantId: tenantId || 'default',
        plannedLoad,
        deleteFn: firestoreDeletePlannedLoad,
      });
    } catch (e) {
      setPlannedLoads(previous);
      throw e instanceof Error ? e : new Error('Failed to delete planned load');
    }
  };

  // ============================================================================
  // Trip functions
  // ============================================================================

  const generateTripNumber = (): string => {
    const prefix = 'T';
    const count = trips.length + 1;
    return `${prefix}${String(count).padStart(5, '0')}`;
  };

  const addTrip = (input: NewTripInput): string => {
    const tripMiles = (input as unknown as { totalMiles?: number; miles?: number }).totalMiles ?? (input as unknown as { miles?: number }).miles;
    if (tripMiles !== undefined) {
      const milesCheck = validateTripMiles(tripMiles);
      if (!milesCheck.ok) throw new Error(milesCheck.error);
    }
    const dateOrderError = assertDeliveryOnOrAfterPickup(input.pickupDate, input.deliveryDate);
    if (dateOrderError) throw new Error(dateOrderError);
    assertEmptyMoveDate(input.isEmptyMove, input.pickupDate);

    const now = new Date();
    const id = generateRecordId();
    const tripNumber = input.tripNumber || generateTripNumber();
    const newTrip: Trip = buildNewTripForSave({
      trip: input as unknown as { pickupDate: string; deliveryDate: string },
      id,
      tripNumber,
      now,
      createdBy: authUser?.uid || 'system',
    }) as unknown as Trip;

    void persistNewTripWithRollback({
      trip: newTrip,
      setTrips,
      save: () => saveTrip(tenantId || 'default', newTrip),
      onError: (e) => {
        console.error('Failed to save trip:', e);
        alert('Failed to save trip: ' + (e instanceof Error ? e.message : 'Unknown error'));
      },
    });

    logger.info('[TMSContext] Trip created', { id, tripNumber });
    return id;
  };

  const updateTrip = async (id: string, updates: Partial<Trip>) => {
    const existingTrip = trips.find(trip => trip.id === id);
    if (!existingTrip) return;
    const dateOrderError = assertDeliveryOnOrAfterPickup(
      updates.pickupDate ?? existingTrip.pickupDate,
      updates.deliveryDate ?? existingTrip.deliveryDate
    );
    if (dateOrderError) throw new Error(dateOrderError);

    let updatedTrip: Trip | null = null;
    const lockedStatuses = new Set([
      LoadStatus.Delivered,
      LoadStatus.DeliveredWithBOL,
      LoadStatus.Invoiced,
      LoadStatus.Paid,
      LoadStatus.Completed,
    ]);
    const loadsToSync: Load[] = [];

    setTrips(prev => prev.map(trip => {
      if (trip.id === id) {
        const updated = { ...trip, ...updates, updatedAt: new Date().toISOString() };
        updatedTrip = updated;
        return updated;
      }
      return trip;
    }));

    if (!updatedTrip) return;

    const loadUpdates: Partial<Load> = {};
    const now = new Date().toISOString();

    if (updates.driverId !== undefined) loadUpdates.driverId = updates.driverId;
    if (updates.driverName !== undefined) loadUpdates.driverName = updates.driverName;

    if (updates.dispatcherId !== undefined) {
      const dispatcher = updates.dispatcherId
        ? employees.find(e => e.id === updates.dispatcherId)
        : null;
      Object.assign(loadUpdates, withDispatcherCommission(loadUpdates, dispatcher));
      if (!updates.dispatcherId) {
        loadUpdates.dispatcherId = undefined;
        loadUpdates.dispatcherName = undefined;
      }
    } else if (updates.dispatcherName !== undefined) {
      loadUpdates.dispatcherName = updates.dispatcherName;
    }

    if (updates.truckId !== undefined) loadUpdates.truckId = updates.truckId;
    if (updates.truckNumber !== undefined) loadUpdates.truckNumber = updates.truckNumber;
    if (updates.trailerId !== undefined) loadUpdates.trailerId = updates.trailerId;
    if (updates.trailerNumber !== undefined) loadUpdates.trailerNumber = updates.trailerNumber;
    if (updates.tripNumber !== undefined) loadUpdates.tripNumber = updates.tripNumber;
    if (updates.pickupDate !== undefined) loadUpdates.pickupDate = updates.pickupDate;
    if (updates.deliveryDate !== undefined) loadUpdates.deliveryDate = updates.deliveryDate;

    if (Object.keys(loadUpdates).length > 0) {
      loadUpdates.updatedAt = now;
      setLoads(prev => prev.map(load => {
        if (load.tripId !== id) return load;
        if (lockedStatuses.has(load.status as LoadStatus) || load.isLocked) {
          return load;
        }
        const updatedLoad = { ...load, ...loadUpdates };
        loadsToSync.push(updatedLoad);
        return updatedLoad;
      }));
    }

    const tid = tenantId || 'default';
    const originalTrips = trips;
    const originalLoads = loads;

    try {
      await saveTrip(tid, updatedTrip);
      if (loadsToSync.length > 0) {
        await Promise.all(loadsToSync.map(l => saveLoad(tid, l)));
      }

      if (Object.keys(loadUpdates).length > 0) {
        logger.info('[TMSContext] Synced trip changes to associated loads', {
          tripId: id,
          tripNumber: updatedTrip.tripNumber,
          updatedFields: Object.keys(loadUpdates),
        });
      }
    } catch (error) {
      setTrips(originalTrips);
      setLoads(originalLoads);
      errorHandler.handle(
        error,
        {
          operation: 'update trip',
          tenantId: tid,
          userId: authUser?.uid,
          metadata: { tripId: id },
        },
        { severity: ErrorSeverity.HIGH }
      );
      throw error;
    }
  };

  const deleteTrip = async (id: string) => {
    const trip = trips.find(t => t.id === id);
    if (!trip) return;

    const blockedStatuses = new Set([
      LoadStatus.Delivered,
      LoadStatus.DeliveredWithBOL,
      LoadStatus.Invoiced,
      LoadStatus.Paid,
      LoadStatus.Completed,
    ]);
    const linkedLiveLoads = loads.filter(l => l.tripId === id);
    const blockedLoads = linkedLiveLoads.filter(
      l => l.isLocked || blockedStatuses.has(l.status as LoadStatus)
    );
    if (blockedLoads.length > 0) {
      const nums = blockedLoads.map(l => l.loadNumber).join(', ');
      alert(
        `Cannot delete trip ${trip.tripNumber}: delivered or locked loads are still linked (${nums}). Unlink or adjust those loads first.`
      );
      throw new Error(`Cannot delete trip ${trip.tripNumber}: ${blockedLoads.length} locked/delivered load(s) linked`);
    }

    if (trip.plannedLoadIds.length > 0) {
      if (!window.confirm(`Trip ${trip.tripNumber} has ${trip.plannedLoadIds.length} load(s). Deleting will unlink these loads. Continue?`)) {
        return;
      }
    }

    const tid = tenantId || 'default';
    const originalTrips = trips;
    const originalLoads = loads;
    const originalPlannedLoads = plannedLoads;

    const isLoadBlocked = (l: Load) =>
      l.isLocked || blockedStatuses.has(l.status as LoadStatus);

    const plannedLoadsToReset: PlannedLoad[] = [];
    trip.plannedLoadIds.forEach(loadId => {
      const pl = plannedLoads.find(p => p.id === loadId);
      if (!pl) return;
      const liveForPlanned = linkedLiveLoads.filter(
        l =>
          l.notes?.includes(pl.systemLoadNumber) ||
          l.loadNumber === (pl.customLoadNumber || pl.systemLoadNumber)
      );
      if (liveForPlanned.some(isLoadBlocked)) return;
      plannedLoadsToReset.push({
        ...pl,
        tripId: undefined,
        tripNumber: undefined,
        status: 'planned' as PlannedLoadStatus,
        currentStep: 1,
        updatedAt: new Date().toISOString(),
      });
    });

    const loadsToClear = linkedLiveLoads.filter(l => !isLoadBlocked(l)).map(load => ({
      ...load,
      tripId: undefined,
      tripNumber: undefined,
      updatedAt: new Date().toISOString(),
    }));

    setPlannedLoads(prev =>
      prev.map(pl => {
        const reset = plannedLoadsToReset.find(r => r.id === pl.id);
        return reset || pl;
      })
    );
    setLoads(prev =>
      prev.map(load => {
        const cleared = loadsToClear.find(c => c.id === load.id);
        return cleared || load;
      })
    );
    setTrips(prev => prev.filter(t => t.id !== id));

    try {
      await Promise.all([
        ...plannedLoadsToReset.map(pl => savePlannedLoad(tid, pl)),
        ...loadsToClear.map(l => saveLoad(tid, l)),
        firestoreDeleteTrip(tid, id),
      ]);
    } catch (error) {
      setTrips(originalTrips);
      setLoads(originalLoads);
      setPlannedLoads(originalPlannedLoads);
      errorHandler.handle(
        error,
        {
          operation: 'delete trip',
          tenantId: tid,
          userId: authUser?.uid,
          metadata: { tripId: id, tripNumber: trip.tripNumber },
        },
        { severity: ErrorSeverity.HIGH }
      );
      throw error;
    }
  };

  /**
   * Dispatch planned loads to a trip.
   * This is the key workflow function that moves loads from "planned" to "dispatched".
   *
   * Workflow: Load Planner → Trips → Loads → Dispatch Board
   *
   * When a trip is created from planned loads:
   * 1. Creates a Trip record
   * 2. Updates PlannedLoad status to 'dispatched'
   * 3. Creates Load entries for the Loads page and Dispatch Board
   */
  const dispatchPlannedLoadsToTrip = async (
    plannedLoadIds: string[],
    tripData: NewTripInput,
    existingTripId?: string
  ): Promise<string> => {
    // Validate all loads exist and are in "planned" status
    const loadsToDispatch = plannedLoadIds.map(id => plannedLoads.find(pl => pl.id === id)).filter(Boolean) as PlannedLoad[];

    if (loadsToDispatch.length !== plannedLoadIds.length) {
      throw new Error('One or more planned loads not found');
    }

    const nonPlannedLoads = loadsToDispatch.filter(pl => pl.status !== 'planned');
    if (nonPlannedLoads.length > 0) {
      throw new Error(`Cannot dispatch loads that are not in "planned" status: ${nonPlannedLoads.map(pl => pl.systemLoadNumber).join(', ')}`);
    }

    // Derive miles from planned loads when the form left totalMiles at 0
    const derivedMiles = loadsToDispatch.reduce(
      (sum, pl) => sum + (Number(pl.totalMiles) || 0),
      0,
    );
    const effectiveMiles = Number(tripData.totalMiles) > 0
      ? Number(tripData.totalMiles)
      : derivedMiles;
    tripData = { ...tripData, totalMiles: effectiveMiles };

    // Hard requirements before creating live loads
    if (!tripData.driverId) throw new Error('Driver is required before dispatch');
    if (!tripData.truckId) throw new Error('Truck is required before dispatch');
    if (!tripData.dispatcherId) throw new Error('Dispatcher is required before dispatch');
    if (!tripData.trailerId && !tripData.trailerNumber) {
      throw new Error('Trailer is required before dispatch');
    }
    if (!(effectiveMiles > 0)) {
      throw new Error('Total miles must be greater than 0 before dispatch');
    }

    for (const pl of loadsToDispatch) {
      // Prefer a direct getDoc — list queries can lag behind Rate Con attach writes
      let plRec = pl as PlannedLoad & {
        documents?: Array<{ type?: string; url?: string; name?: string; fileName?: string }>;
        tmsDocuments?: Array<{ type?: string; url?: string; fileName?: string }>;
        rateConfirmationUrl?: string;
        rateConUrl?: string;
        rateConNumber?: string;
        customer?: { rateConAttached?: boolean };
      };
      try {
        const fresh = await getPlannedLoad(tenantId || 'default', pl.id);
        if (fresh) plRec = { ...plRec, ...fresh };
      } catch {
        /* use in-memory copy */
      }
      const docs: Array<{ type?: string; url?: string; name?: string; fileName?: string }> = [
        ...(plRec.documents || []),
        ...(plRec.tmsDocuments || []),
      ];
      const hasRateCon = Boolean(
        plRec.rateConfirmationUrl
        || plRec.rateConUrl
        || plRec.rateConNumber
        || plRec.customer?.rateConAttached
      ) || docs.some(d => {
        const t = String(d.type || '').toUpperCase().replace(/[\s-]/g, '_');
        const name = String(d.name || d.fileName || '').toLowerCase();
        return t === 'RATE_CON' || t === 'RATECON' || t.includes('RATE')
          || (!!d.url && name.includes('rate'));
      });
      if (!hasRateCon) {
        throw new Error(
          `Rate Confirmation required before dispatching ${pl.systemLoadNumber}. Attach Rate Con on the planned load, wait for “Rate Con Attached”, then try again.`
        );
      }
      const dateOrderError = assertDeliveryOnOrAfterPickup(
        pl.pickups?.[0]?.pickupDate || tripData.pickupDate,
        pl.deliveries?.[pl.deliveries.length - 1]?.deliveryDate || tripData.deliveryDate
      );
      if (dateOrderError) {
        throw new Error(`${dateOrderError} for planned load ${pl.systemLoadNumber}`);
      }
      // Keep memory in sync so subsequent UI checks pass
      if (plRec.rateConUrl || plRec.rateConfirmationUrl || plRec.customer?.rateConAttached) {
        setPlannedLoads(prev =>
          prev.map(p =>
            p.id === pl.id
              ? {
                  ...p,
                  rateConUrl: plRec.rateConUrl || p.rateConUrl,
                  documents: plRec.documents || p.documents,
                  customer: plRec.customer
                    ? { ...p.customer, ...plRec.customer, rateConAttached: true } as PlannedLoad['customer']
                    : p.customer,
                }
              : p
          )
        );
      }
    }

    // Claim planned loads before creating live loads (blocks double-dispatch races)
    for (const pl of loadsToDispatch) {
      if (inFlightPlannedDispatchIds.has(pl.id)) {
        throw new Error(`Planned load ${pl.systemLoadNumber} is already being dispatched.`);
      }
      const loadNum = pl.customLoadNumber || pl.systemLoadNumber;
      const alreadyLive = loads.some(
        l =>
          l.loadNumber === loadNum &&
          (l.notes?.includes(pl.systemLoadNumber) || l.notes?.includes(`Planned Load ${pl.systemLoadNumber}`))
      );
      if (alreadyLive) {
        throw new Error(`Live load already exists for planned load ${pl.systemLoadNumber}.`);
      }
    }
    loadsToDispatch.forEach(pl => inFlightPlannedDispatchIds.add(pl.id));

    const tid = tenantId || 'default';
    const now = new Date().toISOString();
    const originalPlannedSnapshots = loadsToDispatch.map(pl => ({ ...pl }));
    // A unique claim is durable across browser sessions, unlike the in-memory guard.
    // Generate the trip id now so a retry cannot take ownership of a prior dispatch.
    const dispatchClaimEntityId = existingTripId || generateRecordId();
    const claimedPlannedDispatches: PlannedLoad[] = [];
    let newTrip: Trip | null = null;
    let createdLoadIds: string[] = [];

    try {
      for (const plannedLoad of loadsToDispatch) {
        await claimUniqueKey({
          tenantId: tid,
          kind: 'plannedDispatch',
          value: plannedLoad.id,
          entityId: dispatchClaimEntityId,
        });
        claimedPlannedDispatches.push(plannedLoad);
      }

      let tripId = existingTripId;
      let tripNumber = '';

      if (existingTripId) {
        const existing = trips.find(t => t.id === existingTripId);
        if (!existing) throw new Error('Trip not found');
        tripNumber = existing.tripNumber;
      } else {
        tripId = dispatchClaimEntityId;
        tripNumber = tripData.tripNumber || generateTripNumber();
        newTrip = buildNewTripForSave({
          trip: tripData as unknown as { pickupDate: string; deliveryDate: string },
          id: tripId,
          tripNumber,
          now: new Date(now),
          createdBy: authUser?.uid || 'system',
          extra: { plannedLoadIds },
        }) as unknown as typeof newTrip;
      }

      const updatedPlannedLoads: PlannedLoad[] = loadsToDispatch.map(pl => {
        const dispatcher =
          (tripData.dispatcherId && employees.find(e => e.id === tripData.dispatcherId)) ||
          (pl.dispatcherId && employees.find(e => e.id === pl.dispatcherId)) ||
          null;
        const dispatcherFields = getDispatcherAssignmentFields(dispatcher);
        return {
          ...pl,
          status: 'dispatched' as PlannedLoadStatus,
          currentStep: 2,
          tripId: tripId!,
          tripNumber,
          driverId: tripData.driverId,
          driverName: tripData.driverName,
          dispatcherId: dispatcherFields.dispatcherId || tripData.dispatcherId || pl.dispatcherId,
          dispatcherName: dispatcherFields.dispatcherName || tripData.dispatcherName || pl.dispatcherName,
          updatedAt: now,
        };
      });

      const newLoads: Load[] = [];
      for (const plannedLoad of loadsToDispatch) {
        const dispatcher =
          (tripData.dispatcherId && employees.find(e => e.id === tripData.dispatcherId)) ||
          (plannedLoad.dispatcherId && employees.find(e => e.id === plannedLoad.dispatcherId)) ||
          null;
        const dispatcherFields = getDispatcherAssignmentFields(dispatcher);

        const firstPickup = plannedLoad.pickups?.[0];
        const lastDelivery = plannedLoad.deliveries?.[plannedLoad.deliveries?.length - 1 || 0];

        const driver = tripData.driverId
          ? drivers.find(d => d.id === tripData.driverId) || employees.find(e => e.id === tripData.driverId)
          : undefined;

        const plannedDocs = (plannedLoad.documents || [])
          .filter(d => !!d.url)
          .map((d) => {
            const rawType = String(d.type || '').toUpperCase().replace(/[\s-]/g, '_');
            const type =
              rawType === 'RATE_CON' || rawType === 'RATECON'
                ? 'RATE_CON'
                : rawType === 'BOL'
                  ? 'BOL'
                  : rawType === 'POD'
                    ? 'POD'
                    : 'OTHER';
            return {
              id: d.id || generateRecordId(),
              type,
              fileName: d.name || `${type}.pdf`,
              url: d.url,
              uploadedAt: d.uploadedAt || now,
              uploadedBy: authUser?.uid || 'system',
            };
          });
        if (
          plannedLoad.rateConUrl
          && !plannedDocs.some(d => d.type === 'RATE_CON')
        ) {
          plannedDocs.push({
            id: generateRecordId(),
            type: 'RATE_CON',
            fileName: 'rate-con.pdf',
            url: plannedLoad.rateConUrl,
            uploadedAt: now,
            uploadedBy: authUser?.uid || 'system',
          });
        }
        if (
          plannedLoad.bolUrl
          && !plannedDocs.some(d => d.type === 'BOL')
        ) {
          plannedDocs.push({
            id: generateRecordId(),
            type: 'BOL',
            fileName: 'bol.pdf',
            url: plannedLoad.bolUrl,
            uploadedAt: now,
            uploadedBy: authUser?.uid || 'system',
          });
        }

        const draftLoad: Load = {
          id: generateRecordId(),
          loadNumber: plannedLoad.customLoadNumber || plannedLoad.systemLoadNumber,
          status: LoadStatus.Dispatched,
          customerName: plannedLoad.customer?.name || '',
          customerId: plannedLoad.customerId,
          brokerName: plannedLoad.customer?.name || '',
          plannedLoadId: plannedLoad.id,
          driverId: tripData.driverId,
          driverName: tripData.driverName,
          dispatcherId: dispatcherFields.dispatcherId || undefined,
          dispatcherName: dispatcherFields.dispatcherName || undefined,
          dispatcherCommissionType: dispatcherFields.dispatcherCommissionType,
          dispatcherCommissionRate: dispatcherFields.dispatcherCommissionRate || undefined,
          truckId: tripData.truckId,
          truckNumber: tripData.truckNumber,
          trailerId: tripData.trailerId,
          trailerNumber: tripData.trailerNumber,
          originCity: firstPickup?.shipper?.city || tripData.fromCity || '',
          originState: firstPickup?.shipper?.state || tripData.fromState || '',
          destCity: lastDelivery?.consignee?.city || tripData.toCity || '',
          destState: lastDelivery?.consignee?.state || tripData.toState || '',
          pickupDate: firstPickup?.pickupDate || tripData.pickupDate,
          deliveryDate: lastDelivery?.deliveryDate || tripData.deliveryDate,
          rate: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).rate,
          miles: plannedLoad.totalMiles || tripData.totalMiles || 0,
          ratePerMile: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).ratePerMile,
          hasFSC: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).hasFSC,
          fscAmount: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).fscAmount,
          fscType: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).fscType,
          fscRate: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).fscRate,
          hasDetention: (plannedLoad.fees?.accessoryFees?.detention || 0) > 0,
          detentionAmount: plannedLoad.fees?.accessoryFees?.detention || 0,
          hasLumper: (plannedLoad.fees?.accessoryFees?.lumper || 0) > 0,
          lumperAmount: plannedLoad.fees?.accessoryFees?.lumper || 0,
          totalAccessorials:
            (plannedLoad.fees?.accessoryFees?.detention || 0) +
            (plannedLoad.fees?.accessoryFees?.lumper || 0) +
            (plannedLoad.fees?.accessoryFees?.stopOff || 0) +
            (plannedLoad.fees?.accessoryFees?.tarpFee || 0),
          grandTotal: buildLoadFeesFromPlanned(plannedLoad, plannedLoad.totalMiles || tripData.totalMiles || 0).grandTotal,
          bolNumber: firstPickup?.bolNumber,
          documents: plannedDocs as Load['documents'],
          rateConUrl:
            plannedLoad.rateConUrl
            || plannedDocs.find(d => d.type === 'RATE_CON')?.url,
          rateConfirmationUrl:
            plannedLoad.rateConUrl
            || plannedDocs.find(d => d.type === 'RATE_CON')?.url,
          tripId: tripId!,
          tripNumber,
          createdAt: now,
          updatedAt: now,
          createdBy: authUser?.uid || 'system',
          statusHistory: [{
            status: LoadStatus.Dispatched,
            timestamp: now,
            changedBy: authUser?.displayName || authUser?.email || 'system',
            changedByRole: (authUser?.role === 'admin' || authUser?.role === 'dispatcher' ? authUser.role : 'dispatcher') as 'admin' | 'dispatcher',
            changedByUserId: authUser?.uid,
            note: `Dispatched from Trip ${tripNumber}`,
          }],
          notes: `Created from Planned Load ${plannedLoad.systemLoadNumber}. Trip: ${tripNumber}`,
        };

        // Multi-stop: give every stop's state its share of the miles (IFTA/IRP).
        const stopStates = [
          ...(plannedLoad.pickups || []).map(p => p?.shipper?.state || ''),
          ...(plannedLoad.deliveries || []).map(d => d?.consignee?.state || ''),
        ];
        const tripStateMiles = allocateStateMiles({ originState: draftLoad.originState, destState: draftLoad.destState, miles: draftLoad.miles, stopStates });
        if (tripStateMiles.length > 0) draftLoad.stateMiles = tripStateMiles;
        const withCommission = withDispatcherCommission(draftLoad, dispatcher) as Load;
        // Percentage of company gross already includes detention — do not add it again.
        const payFields = computeStoredDriverPayFields(withCommission, driver as Driver | undefined);
        newLoads.push({
          ...withCommission,
          ...payFields,
        });
      }

      createdLoadIds = newLoads.map(l => l.id);

      if (newTrip) setTrips(prev => [newTrip!, ...prev]);
      setPlannedLoads(prev =>
        prev.map(pl => {
          const updated = updatedPlannedLoads.find(u => u.id === pl.id);
          return updated || pl;
        })
      );
      setLoads(prev => [...newLoads, ...prev]);

      await Promise.all([
        ...updatedPlannedLoads.map(pl => savePlannedLoad(tid, pl)),
        ...newLoads.map(l => saveLoad(tid, l)),
        ...(newTrip ? [saveTrip(tid, newTrip)] : []),
      ]);

      newLoads.forEach((newLoad, i) => {
        logger.info('[TMSContext] Load created from planned load dispatch', {
          loadId: newLoad.id,
          loadNumber: newLoad.loadNumber,
          plannedLoadId: loadsToDispatch[i]?.id,
          tripId,
        });
      });

      logger.info('[TMSContext] Planned loads dispatched to trip', {
        tripId,
        tripNumber,
        loadCount: plannedLoadIds.length,
        loadIds: plannedLoadIds,
      });

      return tripId!;
    } catch (error) {
      setPlannedLoads(prev =>
        prev.map(pl => {
          const orig = originalPlannedSnapshots.find(o => o.id === pl.id);
          return orig || pl;
        })
      );
      if (newTrip) {
        setTrips(prev => prev.filter(t => t.id !== newTrip!.id));
      }
      if (createdLoadIds.length > 0) {
        setLoads(prev => prev.filter(l => !createdLoadIds.includes(l.id)));
      }
      await Promise.all([
        ...originalPlannedSnapshots.map(pl => savePlannedLoad(tid, pl).catch(() => {})),
        ...(newTrip ? [firestoreDeleteTrip(tid, newTrip.id).catch(() => {})] : []),
        ...createdLoadIds.map(id => firestoreDeleteLoad(tid, id).catch(() => {})),
        ...claimedPlannedDispatches.map(pl =>
          releaseUniqueKey({
            tenantId: tid,
            kind: 'plannedDispatch',
            value: pl.id,
            entityId: dispatchClaimEntityId,
          }).catch(() => {})
        ),
      ]);
      errorHandler.handle(
        error,
        {
          operation: 'dispatch planned loads to trip',
          tenantId: tid,
          userId: authUser?.uid,
          metadata: { plannedLoadIds },
        },
        { severity: ErrorSeverity.HIGH }
      );
      throw error;
    } finally {
      loadsToDispatch.forEach(pl => inFlightPlannedDispatchIds.delete(pl.id));
    }
  };

  /**
   * Link or unlink a load to/from a trip.
   * When linking, only fills empty assignment fields from the trip (never overwrites
   * an existing driver, truck, trailer, dates, or dispatcher).
   * When unlinking (tripId = null), clears the trip reference from the load.
   */
  const linkLoadToTrip = (loadId: string, tripId: string | null) => {
    const load = loads.find(l => l.id === loadId);
    if (!load) {
      console.error('Load not found:', loadId);
      return;
    }

    if (isLoadLocked(load) && tripId !== null && load.tripId && load.tripId !== tripId) {
      console.error('Cannot reassign delivered/locked load to another trip without adjustment');
      alert(
        `Load ${load.loadNumber} is locked (delivered). Unlink or edit with an adjustment reason before reassigning trips.`
      );
      return;
    }

    const now = new Date().toISOString();
    let loadUpdates: Partial<Load> = { updatedAt: now };

    if (tripId === null) {
      // Unlink from trip
      loadUpdates.tripId = undefined;
      loadUpdates.tripNumber = undefined;
      logger.info('[TMSContext] Load unlinked from trip', { loadId, previousTripId: load.tripId });
    } else {
      // Link to trip
      const trip = trips.find(t => t.id === tripId);
      if (!trip) {
        console.error('Trip not found:', tripId);
        return;
      }

      // Always set trip link; fill missing fields only from trip
      loadUpdates = {
        ...loadUpdates,
        tripId: trip.id,
        tripNumber: trip.tripNumber,
      };
      if (!load.driverId && trip.driverId) {
        loadUpdates.driverId = trip.driverId;
        loadUpdates.driverName = trip.driverName;
      }
      if (!load.truckId && trip.truckId) {
        loadUpdates.truckId = trip.truckId;
        loadUpdates.truckNumber = trip.truckNumber;
      }
      if (!load.trailerId && trip.trailerId) {
        loadUpdates.trailerId = trip.trailerId;
        loadUpdates.trailerNumber = trip.trailerNumber;
      }
      if (!load.pickupDate && trip.pickupDate) {
        loadUpdates.pickupDate = trip.pickupDate;
      }
      if (!load.deliveryDate && trip.deliveryDate) {
        loadUpdates.deliveryDate = trip.deliveryDate;
      }
      if (!load.dispatcherId && trip.dispatcherId) {
        const dispatcher = employees.find(e => e.id === trip.dispatcherId);
        Object.assign(loadUpdates, withDispatcherCommission({}, dispatcher));
      }

      logger.info('[TMSContext] Load linked to trip', {
        loadId,
        loadNumber: load.loadNumber,
        tripId: trip.id,
        tripNumber: trip.tripNumber,
      });
    }

    // Update the load
    setLoads(prev => prev.map(l => {
      if (l.id === loadId) {
        const updatedLoad = { ...l, ...loadUpdates };
        saveLoad(tenantId || 'default', updatedLoad).catch(e =>
          console.error('Failed to save load after trip link:', e)
        );
        return updatedLoad;
      }
      return l;
    }));
  };

  // Legacy dispatcher functions (dispatchers are now employees)
  const addDispatcher = (input: NewDispatcherInput) => {
    // Convert dispatcher input to employee
    addEmployee({
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email || '',
      phone: input.phone || '',
      employeeType: 'dispatcher',
      status: input.status === 'active' ? 'active' : 'inactive',
      employeeNumber: input.employeeId || `DSP-${employees.filter(e => e.employeeType === 'dispatcher').length + 1}`,
      type: 'Company', // Default type for dispatchers
      rateOrSplit: 0, // Not applicable for dispatchers
    });
  };

  const updateDispatcher = (id: string, updates: Partial<Dispatcher>) => {
    // Update corresponding employee
    updateEmployee(id, {
      firstName: updates.firstName,
      lastName: updates.lastName,
      email: updates.email,
      phone: updates.phone,
      status: updates.status === 'active' ? 'active' : 'inactive',
    });
  };

  const deleteDispatcher = (id: string) => {
    deleteEmployee(id);
  };

  // Task management functions
  const updateTaskStatus = (taskId: string, status: Task['status']) => {
    const updated = updateTask(normalizeTenantId(tenantId), taskId, { status });
    if (updated) {
      syncTasks();
    }
  };

  const completeTaskById = (taskId: string) => {
    const updated = updateTask(normalizeTenantId(tenantId), taskId, {
      status: 'completed',
      completedAt: new Date().toISOString(),
      blockers: [],
    });
    if (updated) {
      syncTasks();
    }
  };

  const deleteTaskById = (taskId: string) => {
    const deleted = deleteTask(normalizeTenantId(tenantId), taskId);
    if (deleted) {
      syncTasks();
    }
  };

  const invoiceFeesByLoad = useMemo(() => getInvoiceFeeAllocations(loads, invoices, factoringCompanies),
    [loads, invoices, factoringCompanies]);
  const filteredLoads = useMemo(() => filterLoadsBySearch(loads, searchTerm), [loads, searchTerm]);

  // Keep reports, exports and write controls unmounted until every required read succeeds.
  if (readError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <div role="alert" className="max-w-md rounded-xl bg-white p-6 text-center shadow">
          <h2 className="text-lg font-semibold text-slate-900">{readError}</h2>
          <p className="my-4 text-slate-600">Check your connection and try again. Reports and changes are paused until all data loads.</p>
          <button type="button" className="rounded-lg bg-slate-800 px-4 py-2 text-white"
            onClick={() => setReadAttempt(attempt => attempt + 1)}>Retry</button>
          <button type="button" className="ml-4 text-slate-700 underline" onClick={logout}>Sign Out</button>
        </div>
      </div>
    );
  }
  if (!isDataLoaded) return <div role="status" className="p-8 text-center text-slate-600">Loading company data…</div>;

  return (
    <TMSContext.Provider value={{
      loads: filteredLoads,
      invoiceFeesByLoad,
      employees,
      drivers, // Computed: filtered employees
      invoices,
      settlements,
      trucks,
      trailers,
      expenses,
      factoringCompanies,
      factoringTransactions,
      brokers,
      customers,
      dispatchers, // Computed: filtered employees
      plannedLoads,
      trips,
      tasks,
      kpis,
      addLoad,
      updateLoad,
      refreshLoad,
      updateLoadStatus,
      deleteLoad,
      addEmployee,
      updateEmployee,
      deleteEmployee,
      addDriver, // Legacy
      updateDriver, // Legacy
      deleteDriver, // Legacy
      addTruck,
      updateTruck,
      deleteTruck,
      addTrailer,
      updateTrailer,
      deleteTrailer,
      addInvoice,
      markLoadsFunded,
      updateInvoice,
      recordInvoicePayment,
      deleteInvoice,
      addSettlement,
      updateSettlement,
      markSettlementPaid,
      addLoadsToSettlement,
      deleteSettlement,
      addExpense,
      updateExpense,
      deleteExpense,
      addFactoringCompany,
      updateFactoringCompany,
      deleteFactoringCompany,
      addFactoringTransaction,
      updateFactoringTransaction,
      deleteFactoringTransaction,
      addBroker,
      updateBroker,
      deleteBroker,
      addCustomer,
      updateCustomer,
      deleteCustomer,
      addDispatcher, // Legacy
      updateDispatcher, // Legacy
      deleteDispatcher, // Legacy
      // Planned Load management
      addPlannedLoad,
      updatePlannedLoad,
      deletePlannedLoad,
      // Trip management
      addTrip,
      updateTrip,
      deleteTrip,
      dispatchPlannedLoadsToTrip,
      linkLoadToTrip,
      // Task management
      updateTaskStatus,
      completeTask: completeTaskById,
      deleteTaskById,
      searchTerm,
      setSearchTerm,
      // Cross-page navigation state
      pendingDispatchLoadIds,
      setPendingDispatchLoadIds,
      clearPendingDispatchLoadIds
    }}>
      {children}
    </TMSContext.Provider>
  );
};

export const useTMS = () => {
  const context = useContext(TMSContext);
  if (context === undefined) {
    // During HMR, context might be undefined temporarily
    // Return a safe fallback instead of throwing to prevent app crashes
    if (import.meta.env.DEV) {
      console.warn('useTMS called outside TMSProvider (likely during HMR)');
      // Return a minimal fallback object to prevent crashes during HMR
      return {
        loads: [],
        employees: [],
        drivers: [],
        invoices: [],
        settlements: [],
        trucks: [],
        trailers: [],
        expenses: [],
        factoringCompanies: [],
        factoringTransactions: [],
        brokers: [],
        customers: [],
        dispatchers: [],
        plannedLoads: [],
        trips: [],
        tasks: [],
        kpis: {
          revenue: 0,
          profit: 0,
          activeLoads: 0,
          activeDrivers: 0,
        },
        addLoad: async () => { },
        updateLoad: async () => { },
        updateLoadStatus: async () => { },
        deleteLoad: async () => { },
        addEmployee: async () => { },
        updateEmployee: () => { },
        deleteEmployee: () => { },
        addDriver: () => { },
        updateDriver: () => { },
        deleteDriver: () => { },
        addTruck: async () => '',
        updateTruck: () => { },
        deleteTruck: () => { },
        addTrailer: () => '',
        updateTrailer: () => { },
        deleteTrailer: () => { },
        addInvoice: async () => {
          throw new Error('TMS not ready');
        },
        markLoadsFunded: async () => ({ fundedIds: [], failed: [] }),
        updateInvoice: async () => false,
        deleteInvoice: () => { },
        recordInvoicePayment: async () => {
          throw new Error('TMS not ready');
        },
        addSettlement: async () => '',
        updateSettlement: () => { },
        markSettlementPaid: () => { },
        addLoadsToSettlement: async () => { },
        deleteSettlement: () => { },
        addExpense: async () => { },
        updateExpense: async () => { },
        deleteExpense: async () => { },
        addFactoringCompany: () => { },
        updateFactoringCompany: () => { },
        deleteFactoringCompany: () => { },
        addFactoringTransaction: async () => '',
        updateFactoringTransaction: async () => { },
        deleteFactoringTransaction: () => { },
        addBroker: async () => { },
        updateBroker: () => { },
        deleteBroker: () => { },
        addCustomer: () => { },
        updateCustomer: () => { },
        deleteCustomer: () => { },
        addDispatcher: () => { },
        updateDispatcher: () => { },
        deleteDispatcher: () => { },
        // Planned Load management
        addPlannedLoad: async () => '',
        updatePlannedLoad: async () => { },
        deletePlannedLoad: async () => { },
        // Trip management
        addTrip: () => '',
        updateTrip: () => { },
        deleteTrip: () => { },
        dispatchPlannedLoadsToTrip: async () => '',
        linkLoadToTrip: () => { },
        // Task management
        updateTaskStatus: () => { },
        completeTask: () => { },
        deleteTaskById: () => { },
        searchTerm: '',
        setSearchTerm: () => { },
      } as unknown as TMSContextType;
    }
    throw new Error('useTMS must be used within a TMSProvider');
  }
  return context;
};
