/**
 * Firestore Service - Cloud Data Persistence
 *
 * Handles all CRUD operations with Firestore for tenant-scoped data.
 * Data is stored at: tenants/{tenantId}/{collection}/{docId}
 */

import { STALE_RECORD_MESSAGE, ssnLast4 } from './dataSafety';
import {
  collection,
  doc,
  getDoc,
  getDocs,
  type Query,
  setDoc,
  updateDoc,
  deleteDoc,
  deleteField,
  query,
  orderBy,
  where,
  onSnapshot,
  writeBatch,
  runTransaction
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { Load, Invoice, Settlement, Employee, Truck, Trailer, Expense, FactoringCompany, FactoringTransaction, Broker, Dispatcher, CustomerEntity, PlannedLoad, Trip, Task } from '../types';
import { logger } from './logger';
import { errorHandler, ErrorSeverity } from './errorHandler';

// Collection names
const COLLECTIONS = {
  loads: 'loads',
  invoices: 'invoices',
  settlements: 'settlements',
  employees: 'employees',
  trucks: 'trucks',
  trailers: 'trailers',
  expenses: 'expenses',
  factoringCompanies: 'factoringCompanies',
  factoringTransactions: 'factoringTransactions',
  brokers: 'brokers',
  dispatchers: 'dispatchers',
  customers: 'customers',
  plannedLoads: 'plannedLoads',
  trips: 'trips',
  tasks: 'tasks',
} as const;

type CollectionName = keyof typeof COLLECTIONS;

/**
 * Get collection reference for a tenant
 */
function getCollectionRef(tenantId: string, collectionName: CollectionName) {
  return collection(db, `tenants/${tenantId}/${collectionName}`);
}

/**
 * Get document reference for a tenant
 */
function getDocRef(tenantId: string, collectionName: CollectionName, docId: string) {
  return doc(db, `tenants/${tenantId}/${collectionName}/${docId}`);
}

/**
 * Load all documents from a collection
 */
export function sortByCreatedAtDesc<T>(items: T[]): T[] {
  return [...items].sort((a, b) => {
    const aDate = String((a as { createdAt?: string })?.createdAt || '');
    const bDate = String((b as { createdAt?: string })?.createdAt || '');
    return bDate.localeCompare(aDate);
  });
}

// A cache-only query may return an empty or partial snapshot after a network failure.
async function getVerifiedDocs(ref: Query) {
  const snapshot = await getDocs(ref);
  if (snapshot.metadata?.fromCache) throw new Error('Could not verify the data with the server.');
  return snapshot;
}

export async function loadCollection<T>(tenantId: string, collectionName: CollectionName): Promise<T[]> {
  try {
    const collRef = getCollectionRef(tenantId, collectionName);
    // Do not orderBy(createdAt): Firestore omits docs that lack the field.
    // Sort in code so legacy records without createdAt can never disappear.
    const snapshot = await getVerifiedDocs(collRef);

    const items: T[] = [];
    snapshot.forEach((doc) => {
      // Doc id must win over any embedded `id` field in the document data
      items.push({ ...doc.data(), id: doc.id } as T);
    });
    const sorted = sortByCreatedAtDesc(items);

    logger.debug(`Loaded ${sorted.length} ${collectionName}`, { tenantId, collectionName });
    return sorted;
  } catch (error) {
    errorHandler.handle(
      error,
      {
        operation: `load ${collectionName}`,
        tenantId,
        metadata: { collectionName },
      },
      { severity: ErrorSeverity.HIGH, notifyUser: false }
    );
    throw error;
  }
}

/**
 * Recursively remove undefined values (Firestore rejects undefined at any depth).
 * Leaves Date / class instances (FieldValue, Timestamp, DocumentReference) intact.
 */
export function removeUndefinedValues<T>(value: T): T {
  if (value === undefined || value === null) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => removeUndefinedValues(item)) as T;
  }
  if (typeof value !== 'object') {
    return value;
  }
  if (value instanceof Date) {
    return value;
  }
  const ctor = (value as object).constructor;
  if (ctor && ctor !== Object) {
    return value;
  }

  const cleaned: Record<string, unknown> = {};
  for (const [key, nested] of Object.entries(value as Record<string, unknown>)) {
    if (nested === undefined) continue;
    cleaned[key] = removeUndefinedValues(nested);
  }
  return cleaned as T;
}

/**
 * Save a document to a collection
 */
export async function saveDocument<T extends { id: string }>(
  tenantId: string,
  collectionName: CollectionName,
  data: T
): Promise<void> {
  try {
    const docRef = getDocRef(tenantId, collectionName, data.id);
    const dataToSave = removeUndefinedValues({
      ...data,
      updatedAt: (data as { updatedAt?: string }).updatedAt || new Date().toISOString(),
    });

    await setDoc(docRef, dataToSave, { merge: true });
    logger.debug(`Saved ${collectionName}/${data.id}`, { tenantId, collectionName, docId: data.id });
  } catch (error) {
    errorHandler.handle(
      error,
      {
        operation: `save ${collectionName}`,
        tenantId,
        metadata: { collectionName, docId: data.id },
      },
      { severity: ErrorSeverity.HIGH, rethrow: true }
    );
  }
}

/**
 * Update a document in a collection
 */
export async function updateDocument(
  tenantId: string,
  collectionName: CollectionName,
  docId: string,
  updates: Record<string, unknown>
): Promise<void> {
  try {
    const docRef = getDocRef(tenantId, collectionName, docId);

    const cleanUpdates = removeUndefinedValues({
      ...updates,
      updatedAt: (collectionName === 'loads' && updates.updatedAt) || new Date().toISOString(),
    });

    await updateDoc(docRef, cleanUpdates);
    logger.debug(`Updated ${collectionName}/${docId}`, { tenantId, collectionName, docId });
  } catch (error) {
    errorHandler.handle(
      error,
      {
        operation: `update ${collectionName}`,
        tenantId,
        metadata: { collectionName, docId },
      },
      { severity: ErrorSeverity.HIGH, rethrow: true }
    );
  }
}

/**
 * Delete a document from a collection
 */
export async function deleteDocument(
  tenantId: string,
  collectionName: CollectionName,
  docId: string
): Promise<void> {
  try {
    const docRef = getDocRef(tenantId, collectionName, docId);
    await deleteDoc(docRef);
    logger.debug(`Deleted ${collectionName}/${docId}`, { tenantId, collectionName, docId });
  } catch (error) {
    errorHandler.handle(
      error,
      {
        operation: `delete ${collectionName}`,
        tenantId,
        metadata: { collectionName, docId },
      },
      { severity: ErrorSeverity.HIGH, rethrow: true }
    );
  }
}

/**
 * Subscribe to real-time updates for a collection
 */
export function subscribeToCollection<T>(
  tenantId: string,
  collectionName: CollectionName,
  callback: (items: T[]) => void,
  onError?: (error: Error) => void
): () => void {
  const collRef = getCollectionRef(tenantId, collectionName);
  const q = query(collRef, orderBy('createdAt', 'desc'));

  logger.debug(`Subscribing to ${collectionName}`, { tenantId, collectionName });

  const unsubscribe = onSnapshot(
    q,
    (snapshot) => {
      const items: T[] = [];
      snapshot.forEach((doc) => {
        // Doc id must win over any embedded `id` field in the document data
        items.push({ ...doc.data(), id: doc.id } as T);
      });
      callback(items);
    },
    (error) => {
      errorHandler.handle(
        error,
        {
          operation: `subscribe to ${collectionName}`,
          tenantId,
          metadata: { collectionName },
        },
        { severity: ErrorSeverity.MEDIUM, notifyUser: false }
      );
      if (onError) {
        onError(error as Error);
      }
    }
  );

  return unsubscribe;
}

/**
 * Batch save multiple documents
 */
export async function batchSave<T extends { id: string }>(
  tenantId: string,
  collectionName: CollectionName,
  items: T[]
): Promise<void> {
  if (items.length === 0) return;

  try {
    const batch = writeBatch(db);

    items.forEach((item) => {
      const docRef = getDocRef(tenantId, collectionName, item.id);
      const dataToSave = removeUndefinedValues({
        ...item,
        updatedAt: new Date().toISOString(),
      });

      batch.set(docRef, dataToSave, { merge: true });
    });

    await batch.commit();
    logger.debug(`Batch saved ${items.length} ${collectionName}`, {
      tenantId,
      collectionName,
      count: items.length,
    });
  } catch (error) {
    errorHandler.handle(
      error,
      {
        operation: `batch save ${collectionName}`,
        tenantId,
        metadata: { collectionName, count: items.length },
      },
      { severity: ErrorSeverity.HIGH, rethrow: true }
    );
  }
}

/**
 * Atomically patch multiple load documents (funding fields only).
 * Avoids parallel full-doc updateLoad races that left sibling loads unfunded.
 */
export async function batchPatchLoads(
  tenantId: string,
  patches: Array<{ id: string; updates: Record<string, unknown> }>
): Promise<void> {
  if (patches.length === 0) return;

  try {
    // Firestore batches are limited to 500 ops
    for (let i = 0; i < patches.length; i += 450) {
      const chunk = patches.slice(i, i + 450);
      const batch = writeBatch(db);
      chunk.forEach(({ id, updates }) => {
        const docRef = getDocRef(tenantId, 'loads', id);
        batch.update(
          docRef,
          removeUndefinedValues({
            ...updates,
            updatedAt: updates.updatedAt || new Date().toISOString(),
          }) as Record<string, unknown>
        );
      });
      await batch.commit();
    }
    logger.debug(`Batch patched ${patches.length} loads`, { tenantId, count: patches.length });
  } catch (error) {
    errorHandler.handle(
      error,
      {
        operation: 'batch patch loads',
        tenantId,
        metadata: { count: patches.length },
      },
      { severity: ErrorSeverity.HIGH, rethrow: true }
    );
  }
}

// =============================================
// Type-specific loaders
// =============================================

// Uploads use Firestore server timestamps. Keep the same version format after refresh and reload.
function readVersion(value: unknown): string | undefined {
  const timestamp = value as { toDate?: () => Date };
  if (typeof timestamp?.toDate === 'function') return timestamp.toDate().toISOString();
  return value == null ? undefined : String(value);
}

export async function loadLoads(tenantId: string): Promise<Load[]> {
  const loads = await loadCollection<Load>(tenantId, 'loads');
  return loads.map(load => ({ ...load, updatedAt: readVersion(load.updatedAt) }));
}
export const loadInvoices = (tenantId: string) => loadCollection<Invoice>(tenantId, 'invoices');
export const loadSettlements = (tenantId: string) => loadCollection<Settlement>(tenantId, 'settlements');
export const loadEmployees = (tenantId: string) => loadCollection<Employee>(tenantId, 'employees');

/** Role-aware loads: rules are not filters, so non-admin roles must use constrained queries. */
export async function loadEmployeesForUser(tenantId: string, role?: string, uid?: string): Promise<Employee[]> {
  if (!uid || role === 'admin' || role === 'accountant' || role === 'dispatcher') return loadEmployees(tenantId);
  const snap = await getVerifiedDocs(query(getCollectionRef(tenantId, 'employees'), where('linkedUserId', '==', uid)));
  return sortByCreatedAtDesc(snap.docs.map(d => ({ ...d.data(), id: d.id } as Employee)));
}
export async function loadSettlementsForUser(tenantId: string, role?: string, uid?: string): Promise<Settlement[]> {
  if (!uid || role === 'admin' || role === 'accountant') return loadSettlements(tenantId);
  const snap = await getVerifiedDocs(query(getCollectionRef(tenantId, 'settlements'), where('userId', '==', uid)));
  const own = snap.docs.map(d => ({ ...d.data(), id: d.id } as Settlement));
  if (role !== 'dispatcher') return sortByCreatedAtDesc(own);
  // Dispatchers also see driver settlements when the company allows it
  // (Settings > Dispatchers can see driver pay). Refused by the rules when off.
  let driverSettlements: Settlement[] = [];
  try {
    const ds = await getVerifiedDocs(query(getCollectionRef(tenantId, 'settlements'), where('type', '==', 'driver')));
    driverSettlements = ds.docs.map(d => ({ ...d.data(), id: d.id } as Settlement));
  } catch (error) {
    // Only access denied is expected when the optional pay setting is off.
    if ((error as { code?: string })?.code !== 'permission-denied') throw error;
  }
  const byId = new Map<string, Settlement>();
  for (const s of [...own, ...driverSettlements]) byId.set(s.id, s);
  return sortByCreatedAtDesc([...byId.values()]);
}
export const loadTrucks = (tenantId: string) => loadCollection<Truck>(tenantId, 'trucks');
export const loadTrailers = (tenantId: string) => loadCollection<Trailer>(tenantId, 'trailers');
export const loadExpenses = (tenantId: string) => loadCollection<Expense>(tenantId, 'expenses');
export const loadFactoringCompanies = (tenantId: string) => loadCollection<FactoringCompany>(tenantId, 'factoringCompanies');
export const loadFactoringTransactions = (tenantId: string) => loadCollection<FactoringTransaction>(tenantId, 'factoringTransactions');
export const loadBrokers = (tenantId: string) => loadCollection<Broker>(tenantId, 'brokers');
export const loadDispatchers = (tenantId: string) => loadCollection<Dispatcher>(tenantId, 'dispatchers');
export const loadCustomers = (tenantId: string) => loadCollection<CustomerEntity>(tenantId, 'customers');
export const loadPlannedLoads = (tenantId: string) => loadCollection<PlannedLoad>(tenantId, 'plannedLoads');
export const loadTrips = (tenantId: string) => loadCollection<Trip>(tenantId, 'trips');

// =============================================
// Type-specific savers
// =============================================

export async function updateDocumentWithVersion<T extends { id: string; updatedAt?: string }>(
  tenantId: string,
  collectionName: string,
  record: T,
  expectedUpdatedAt?: string
): Promise<void> {
  const ref = doc(db, `tenants/${tenantId}/${collectionName}`, record.id);
  const payload = removeUndefinedValues({
    ...record,
    updatedAt: record.updatedAt || new Date().toISOString(),
  }) as Record<string, unknown>;
  try {
    await runTransaction(db, async transaction => {
      const snapshot = await transaction.get(ref);
      // A versionless legacy load can be upgraded only while it is still versionless.
      if (!snapshot.exists() || readVersion(snapshot.data().updatedAt) !== expectedUpdatedAt) {
        throw new Error(STALE_RECORD_MESSAGE);
      }
      transaction.set(ref, payload, { merge: true });
    });
  } catch (error) {
    // A blind queued write could undo a newer rate after reconnecting.
    if ((error as { code?: string })?.code === 'unavailable' || (error instanceof Error && /offline/i.test(error.message))) {
      throw new Error('Could not verify this load. Reconnect and reload before trying again.');
    }
    throw error;
  }
}

export const saveLoad = (tenantId: string, load: Load) => saveDocument(tenantId, 'loads', load);

/** Persist FieldValue.delete() for load settlement links (merge:true cannot clear with undefined). */
export async function clearLoadSettlementLinks(
  tenantId: string,
  loadId: string,
  fields: Array<'settlementId' | 'settlementNumber' | 'dispatcherSettlementId' | 'dispatcherSettlementNumber'>
): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  fields.forEach(f => {
    updates[f] = deleteField();
  });
  await updateDocument(tenantId, 'loads', loadId, updates);
}

/** Unlock a load after invoice deletion and clear invoice/payment link fields. */
export async function clearLoadInvoiceLinks(
  tenantId: string,
  loadId: string,
  restoredStatus?: string
): Promise<void> {
  const updates: Record<string, unknown> = {
    updatedAt: new Date().toISOString(),
    invoiceId: deleteField(),
    invoiceNumber: deleteField(),
    invoicedAt: deleteField(),
    lockedAt: deleteField(),
    paymentReceivedDate: deleteField(),
    paymentAmount: deleteField(),
    isLocked: false,
    paymentReceived: false,
  };
  if (restoredStatus) updates.status = restoredStatus;
  const docRef = getDocRef(tenantId, 'loads', loadId);
  await updateDoc(docRef, updates);
}
export const saveInvoice = (tenantId: string, invoice: Invoice) => saveDocument(tenantId, 'invoices', invoice);
export const saveSettlement = (tenantId: string, settlement: Settlement) => saveDocument(tenantId, 'settlements', settlement);
export const saveEmployee = async (tenantId: string, employee: Employee) => {
  const { ssn: _ssn, ...rest } = employee as Employee & { ssn?: string };
  const last4 = ssnLast4(employee.ssn) || ssnLast4(employee.ssnLast4);
  const payload = removeUndefinedValues({
    ...rest,
    ...(last4 ? { ssnLast4: last4 } : {}),
    updatedAt: employee.updatedAt || new Date().toISOString(),
  }) as Record<string, unknown>;
  payload.ssn = deleteField();
  await setDoc(doc(db, `tenants/${tenantId}/employees`, employee.id), payload, { merge: true });
};
export const saveTruck = (tenantId: string, truck: Truck) => saveDocument(tenantId, 'trucks', truck);
export const saveTrailer = (tenantId: string, trailer: Trailer) => saveDocument(tenantId, 'trailers', trailer);
export const saveExpense = (tenantId: string, expense: Expense) => saveDocument(tenantId, 'expenses', expense);

/** Clear optional expense assignment fields (merge cannot remove with undefined). */
export async function clearExpenseFields(
  tenantId: string,
  expenseId: string,
  fields: Array<'driverId' | 'driverName' | 'truckId' | 'truckNumber' | 'settlementId'>
): Promise<void> {
  const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
  fields.forEach(f => {
    updates[f] = deleteField();
  });
  await updateDocument(tenantId, 'expenses', expenseId, updates);
}
export const saveFactoringCompany = (tenantId: string, fc: FactoringCompany) => saveDocument(tenantId, 'factoringCompanies', fc);
export const saveFactoringTransaction = (tenantId: string, tx: FactoringTransaction) => saveDocument(tenantId, 'factoringTransactions', tx);
export const saveBroker = (tenantId: string, broker: Broker) => saveDocument(tenantId, 'brokers', broker);
export const saveDispatcher = (tenantId: string, dispatcher: Dispatcher) => saveDocument(tenantId, 'dispatchers', dispatcher);
export const saveCustomer = (tenantId: string, customer: CustomerEntity) => saveDocument(tenantId, 'customers', customer);
export const savePlannedLoad = (tenantId: string, plannedLoad: PlannedLoad) => saveDocument(tenantId, 'plannedLoads', plannedLoad);
export const saveTrip = (tenantId: string, trip: Trip) => saveDocument(tenantId, 'trips', trip);
export const saveTask = (tenantId: string, task: Task) => saveDocument(tenantId, 'tasks', task);

// =============================================
// Type-specific deleters
// =============================================

export const deleteLoad = (tenantId: string, id: string) => deleteDocument(tenantId, 'loads', id);

/**
 * Atomically unlink a load from invoices/settlements and delete the load document.
 */
export async function deleteLoadWithUnlink(params: {
  tenantId: string;
  loadId: string;
  invoices: Invoice[];
  settlements: Settlement[];
}): Promise<void> {
  const { tenantId, loadId, invoices, settlements } = params;
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  for (const inv of invoices) {
    const updates: Record<string, unknown> = { updatedAt: now };
    if (inv.loadId === loadId) updates.loadId = deleteField();
    if (inv.loadIds?.includes(loadId)) {
      const filtered = inv.loadIds.filter(lid => lid !== loadId);
      updates.loadIds = filtered.length > 0 ? filtered : deleteField();
    }
    batch.update(getDocRef(tenantId, 'invoices', inv.id), updates);
  }
  for (const sett of settlements) {
    const updates: Record<string, unknown> = { updatedAt: now };
    if (sett.loadId === loadId) updates.loadId = deleteField();
    if (sett.loadIds?.includes(loadId)) {
      const filtered = sett.loadIds.filter(lid => lid !== loadId);
      updates.loadIds = filtered.length > 0 ? filtered : deleteField();
    }
    if (sett.loads?.some(snapshot => snapshot.loadId === loadId)) {
      const filtered = sett.loads.filter(snapshot => snapshot.loadId !== loadId);
      updates.loads = filtered.length > 0 ? filtered : deleteField();
    }
    batch.update(getDocRef(tenantId, 'settlements', sett.id), updates);
  }
  batch.delete(getDocRef(tenantId, 'loads', loadId));
  await batch.commit();
}
export const deleteInvoice = (tenantId: string, id: string) => deleteDocument(tenantId, 'invoices', id);
export const deleteSettlement = (tenantId: string, id: string) => deleteDocument(tenantId, 'settlements', id);
export const deleteEmployee = (tenantId: string, id: string) => deleteDocument(tenantId, 'employees', id);
export const deleteTruck = (tenantId: string, id: string) => deleteDocument(tenantId, 'trucks', id);
export const deleteTrailer = (tenantId: string, id: string) => deleteDocument(tenantId, 'trailers', id);
export const deleteExpense = (tenantId: string, id: string) => deleteDocument(tenantId, 'expenses', id);
export const deleteFactoringCompany = (tenantId: string, id: string) => deleteDocument(tenantId, 'factoringCompanies', id);
export const deleteFactoringTransaction = (tenantId: string, id: string) => deleteDocument(tenantId, 'factoringTransactions', id);
export const deleteBroker = (tenantId: string, id: string) => deleteDocument(tenantId, 'brokers', id);
export const deleteDispatcher = (tenantId: string, id: string) => deleteDocument(tenantId, 'dispatchers', id);
export const deleteCustomer = (tenantId: string, id: string) => deleteDocument(tenantId, 'customers', id);
export const deletePlannedLoad = (tenantId: string, id: string) => deleteDocument(tenantId, 'plannedLoads', id);

/** Fetch one load, for example after a document upload changed it on the server. */
export async function getLoadById(tenantId: string, id: string): Promise<Load | null> {
  const snap = await getDoc(getDocRef(tenantId, 'loads', id));
  if (snap.metadata?.fromCache) throw new Error('Could not verify the latest load.');
  if (!snap.exists()) return null;
  const data = snap.data() as Record<string, unknown>;
  const updatedAt = readVersion(data.updatedAt);
  return { ...data, updatedAt, id: snap.id } as Load;
}

/** Fetch a single planned load (avoids list/orderBy races during Rate Con attach → dispatch). */
export async function getPlannedLoad(
  tenantId: string,
  id: string
): Promise<PlannedLoad | null> {
  try {
    const snap = await getDoc(getDocRef(tenantId, 'plannedLoads', id));
    if (!snap.exists()) return null;
    return { ...snap.data(), id: snap.id } as PlannedLoad;
  } catch (error) {
    errorHandler.handle(
      error,
      { operation: 'get plannedLoad', tenantId, metadata: { docId: id } },
      { severity: ErrorSeverity.MEDIUM, rethrow: false }
    );
    return null;
  }
}

/** Partial update helper used by factoring Mark All Funded (avoids full-doc overwrite races). */
export async function patchLoadFields(
  tenantId: string,
  loadId: string,
  updates: Record<string, unknown>
): Promise<void> {
  await updateDocument(tenantId, 'loads', loadId, updates);
}
export const deleteTrip = (tenantId: string, id: string) => deleteDocument(tenantId, 'trips', id);
export const deleteTaskDoc = (tenantId: string, id: string) => deleteDocument(tenantId, 'tasks', id);
export const loadTasksCollection = (tenantId: string) => loadCollection<Task>(tenantId, 'tasks');

/**
 * Atomically save a parent document (invoice/settlement) with linked load updates.
 * All-or-nothing — avoids orphan invoice/settlement without load links.
 */
export async function commitParentWithLinkedLoads(params: {
  tenantId: string;
  parentCollection: 'invoices' | 'settlements';
  parent: { id: string } & Record<string, unknown>;
  linkedLoads: Array<{ id: string } & Record<string, unknown>>;
}): Promise<void> {
  const { tenantId, parentCollection, parent, linkedLoads } = params;
  const batch = writeBatch(db);
  const now = new Date().toISOString();

  batch.set(
    getDocRef(tenantId, parentCollection, parent.id),
    removeUndefinedValues({ ...parent, updatedAt: now }),
    { merge: true }
  );

  for (const load of linkedLoads) {
    // Link patches require an existing load. A missing load must fail the whole batch.
    batch.update(
      getDocRef(tenantId, 'loads', load.id),
      removeUndefinedValues({ ...load, updatedAt: load.updatedAt || now })
    );
  }

  await batch.commit();
  logger.debug(`Committed ${parentCollection}/${parent.id} with ${linkedLoads.length} load links`, {
    tenantId,
    parentCollection,
    parentId: parent.id,
  });
}

/**
 * Atomically remove a pending settlement and release its load and expense links.
 */
export async function deleteSettlementWithUnlink(params: {
  tenantId: string;
  settlementId: string;
  loadClears: Array<{
    loadId: string;
    fields: Array<'settlementId' | 'settlementNumber' | 'dispatcherSettlementId' | 'dispatcherSettlementNumber'>;
  }>;
  /** Company expenses this settlement took back: released in the same save. */
  expenseIds?: string[];
  /** Carried balances this settlement deducted: their claims are released in the same save. */
  carrySourceIds?: string[];
}): Promise<void> {
  const { tenantId, settlementId, loadClears, expenseIds = [], carrySourceIds = [] } = params;
  const batch = writeBatch(db);
  batch.delete(getDocRef(tenantId, 'settlements', settlementId));
  for (const id of carrySourceIds) batch.delete(doc(db, `tenants/${tenantId}/uniqueKeys`, carryClaimDocId(id)));
  for (const clear of loadClears) {
    const updates: Record<string, unknown> = { updatedAt: new Date().toISOString() };
    clear.fields.forEach(f => {
      updates[f] = deleteField();
    });
    batch.update(getDocRef(tenantId, 'loads', clear.loadId), updates);
  }
  for (const expenseId of new Set(expenseIds)) {
    batch.update(getDocRef(tenantId, 'expenses', expenseId), {
      settlementId: deleteField(),
      settlementNumber: deleteField(),
      updatedAt: new Date().toISOString(),
    });
  }
  await batch.commit();
}

/**
 * Atomically delete an invoice and clear invoice links on loads.
 */
export async function deleteInvoiceWithUnlink(params: {
  tenantId: string;
  invoiceId: string;
  loadIds: string[];
  restoredStatusByLoadId?: Record<string, string>;
  factoringTransactionIds?: string[];
}): Promise<void> {
  const { tenantId, invoiceId, loadIds, restoredStatusByLoadId = {}, factoringTransactionIds = [] } = params;
  const batch = writeBatch(db);
  batch.delete(getDocRef(tenantId, 'invoices', invoiceId));
  for (const txId of factoringTransactionIds) {
    batch.delete(getDocRef(tenantId, 'factoringTransactions', txId));
  }
  for (const loadId of loadIds) {
    const updates: Record<string, unknown> = {
      updatedAt: new Date().toISOString(),
      invoiceId: deleteField(),
      invoiceNumber: deleteField(),
      invoicedAt: deleteField(),
      lockedAt: deleteField(),
      paymentReceivedDate: deleteField(),
      paymentAmount: deleteField(),
      isLocked: false,
      paymentReceived: false,
    };
    if (restoredStatusByLoadId[loadId]) {
      updates.status = restoredStatusByLoadId[loadId];
    }
    batch.update(getDocRef(tenantId, 'loads', loadId), updates);
  }
  await batch.commit();
}



/** Claim marker that a carried owner operator balance was taken by one settlement (never twice). */
export function carryClaimDocId(sourceSettlementId: string): string {
  return `carryConsumed_${sourceSettlementId.replace(/[/#[\]]/g, '_')}`;
}

/**
 * Save a settlement and everything it claims in ONE transaction: the settlement,
 * its load links, the company expenses it takes back, and the carried balances it
 * deducts. Every claimed item is re-read first; if another settlement already has
 * it (two people clicking Generate at once), nothing at all is written.
 *
 * mode 'create': the settlement must not exist yet (create only).
 * mode 'append': the settlement must exist and still be pending.
 */
/** A version strictly later than `previous` (two writes in the same millisecond never share one). */
export function laterVersion(previous: unknown, now: string): string {
  const prior = Date.parse(typeof previous === 'string' ? previous : '');
  return new Date(Math.max(Date.parse(now), (Number.isFinite(prior) ? prior : 0) + 1)).toISOString();
}

export async function commitSettlementTransaction(params: {
  tenantId: string;
  mode: 'create' | 'append';
  settlement: { id: string; settlementNumber?: string } & Record<string, unknown>;
  linkAs: 'driver' | 'dispatcher';
  loadIds: string[];
  expenseIds: string[];
  carrySourceIds: string[];
  /**
   * The version (updatedAt) of each load as the screen had it when it worked out the pay.
   * If a load was changed since, nothing is saved: the pay would be computed on old numbers.
   */
  loadVersions?: Record<string, string | undefined>;
}): Promise<Record<string, string>> {
  const { tenantId, mode, settlement, linkAs, loadIds, expenseIds, carrySourceIds, loadVersions = {} } = params;
  const idField = linkAs === 'dispatcher' ? 'dispatcherSettlementId' : 'settlementId';
  const numberField = linkAs === 'dispatcher' ? 'dispatcherSettlementNumber' : 'settlementNumber';
  const settlementRef = getDocRef(tenantId, 'settlements', settlement.id);
  const loadRefs = loadIds.map(id => getDocRef(tenantId, 'loads', id));
  const expenseRefs = expenseIds.map(id => getDocRef(tenantId, 'expenses', id));
  const claimRefs = carrySourceIds.map(id => doc(db, `tenants/${tenantId}/uniqueKeys`, carryClaimDocId(id)));
  const now = new Date().toISOString();

  return runTransaction(db, async tx => {
    // Reads first (Firestore requires every read before any write).
    const sSnap = await tx.get(settlementRef);
    const loadSnaps = await Promise.all(loadRefs.map(r => tx.get(r)));
    const expenseSnaps = await Promise.all(expenseRefs.map(r => tx.get(r)));
    const claimSnaps = await Promise.all(claimRefs.map(r => tx.get(r)));

    if (mode === 'create' && sSnap.exists()) throw new Error('This settlement was already saved. Reload the page.');
    if (mode === 'append') {
      if (!sSnap.exists()) throw new Error('Settlement not found. Reload the page.');
      if ((sSnap.data()?.status || 'pending') !== 'pending') throw new Error('Only a pending settlement can get more loads.');
    }
    loadSnaps.forEach((snap, i) => {
      if (!snap.exists()) throw new Error('A selected load no longer exists. Reload the page.');
      const owner = snap.data()?.[idField];
      if (owner && owner !== settlement.id) {
        const num = snap.data()?.loadNumber || loadIds[i];
        throw new Error(`Load ${num} is already on settlement ${snap.data()?.[numberField] || owner}. Reload the page and try again.`);
      }
      const expected = loadVersions[loadIds[i]];
      if (expected !== undefined && (snap.data()?.updatedAt || undefined) !== expected) {
        const num = snap.data()?.loadNumber || loadIds[i];
        throw new Error(`Load ${num} was changed by someone else after this page loaded it. Reload the page and try again.`);
      }
    });
    expenseSnaps.forEach(snap => {
      if (!snap.exists()) throw new Error('An expense to take back no longer exists. Reload the page.');
      const owner = snap.data()?.settlementId;
      if (owner && owner !== settlement.id) throw new Error('An expense in this settlement was already taken back by another settlement. Reload the page and try again.');
    });
    claimSnaps.forEach(snap => {
      const owner = snap.exists() ? snap.data()?.entityId : undefined;
      if (owner && owner !== settlement.id) throw new Error('A carried balance in this settlement was already taken by another settlement. Reload the page and try again.');
    });

    // Writes: all or nothing.
    const clean = removeUndefinedValues({ ...settlement, updatedAt: now });
    if (mode === 'create') tx.set(settlementRef, clean);
    else tx.set(settlementRef, clean, { merge: true });
    // Each linked load gets a newer version than the one just read.
    const versions: Record<string, string> = {};
    loadRefs.forEach((r, i) => {
      versions[loadIds[i]] = laterVersion(loadSnaps[i].data()?.updatedAt, now);
      tx.update(r, { [idField]: settlement.id, [numberField]: settlement.settlementNumber || '', updatedAt: versions[loadIds[i]] });
    });
    expenseRefs.forEach(r => tx.update(r, { settlementId: settlement.id, updatedAt: now }));
    claimRefs.forEach((r, i) => tx.set(r, { kind: 'carryConsumed', value: carrySourceIds[i], entityId: settlement.id, createdAt: now, updatedAt: now }));
    return versions;
  });
}

/**
 * Record something on an invoice and its loads in ONE transaction, computed from the
 * CURRENT saved invoice and loads (not a copy held by this screen). Two people recording
 * payments at once both count; a missing linked load stops everything.
 * `compute` gets the fresh invoice and its loads and returns what to write.
 */
export async function commitInvoiceTransaction<TInv extends { id: string }, TLoad extends { id: string }>(params: {
  tenantId: string;
  invoiceId: string;
  /** false: a load that no longer exists is skipped instead of stopping the save (plain edits). */
  requireLoads?: boolean;
  compute: (invoice: TInv, loads: TLoad[]) => { invoice: TInv; loadPatches: Array<{ id: string; patch: Record<string, unknown> }> };
}): Promise<{ invoice: TInv; loads: TLoad[] }> {
  const { tenantId, invoiceId, compute, requireLoads = true } = params;
  const invoiceRef = getDocRef(tenantId, 'invoices', invoiceId);
  return runTransaction(db, async tx => {
    const invSnap = await tx.get(invoiceRef);
    if (!invSnap.exists()) throw new Error('Invoice not found. Reload the page.');
    const invoice = { ...(invSnap.data() as Record<string, unknown>), id: invoiceId } as unknown as TInv;
    const raw = invoice as unknown as { loadId?: string; loadIds?: string[] };
    const loadIds = Array.from(new Set([...(raw.loadId ? [raw.loadId] : []), ...(raw.loadIds || [])]));
    const loadSnaps = await Promise.all(loadIds.map(id => tx.get(getDocRef(tenantId, 'loads', id))));
    const missing = loadIds.filter((_, i) => !loadSnaps[i].exists());
    if (missing.length > 0 && requireLoads) throw new Error(`A load on this invoice is missing (${missing.join(', ')}). Nothing was saved.`);
    const loads = loadSnaps
      .map((s, i) => (s.exists() ? ({ ...(s.data() as Record<string, unknown>), id: loadIds[i] }) as unknown as TLoad : null))
      .filter((l): l is TLoad => l !== null);
    const result = compute(invoice, loads);
    const now = new Date().toISOString();
    tx.set(invoiceRef, removeUndefinedValues({ ...result.invoice, updatedAt: now }));
    for (const p of result.loadPatches) {
      if (!loads.some(l => l.id === p.id)) throw new Error('Only loads on this invoice can be changed with it.');
      const prior = loads.find(l => l.id === p.id) as unknown as { updatedAt?: string } | undefined;
      p.patch = { ...p.patch, updatedAt: laterVersion(prior?.updatedAt, now) };
      tx.update(getDocRef(tenantId, 'loads', p.id), removeUndefinedValues(p.patch));
    }
    const patched = loads.map(l => {
      const p = result.loadPatches.find(x => x.id === l.id);
      return p ? ({ ...l, ...p.patch } as TLoad) : l;
    });
    return { invoice: result.invoice, loads: patched };
  });
}
