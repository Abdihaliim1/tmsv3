import React, { useState, useEffect, useMemo } from 'react';
import { useRememberedState } from '../hooks/useRememberedState';
import { alertOnce } from '../services/notifications';
import { useModalKeyboard } from '../hooks/useModalKeyboard';
import { Plus, Download, Printer, RefreshCw, Eye, Trash2, DollarSign, Users, Clock, Calculator, Search, X, Truck, MapPin, Calendar, CheckCircle } from 'lucide-react';
import { useTMS } from '../context/TMSContext';
import { useCompany } from '../context/CompanyContext';
import { Settlement, Load, LoadStatus } from '../types';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { generateSettlementPDF } from '../services/settlementPDF';
import {
  calculateDriverPay,
  formatDriverPayRate,
  resolveDriverPayment,
  getLoadMiles,
  getLoadRevenue,
  resolveDispatcherCommission,
  getLumperAmount,
  getLoadDispatcherCommissionAmount,
  isTonuWithoutStoredPay,
  isTonuLoad,
  driverGetsTonu,
} from '../services/businessLogic';
import {
  computeSettlementPay,
  sanitizeMoneyInput,
  sumStoredDeductions,
  validateSettlementPay,
  type SettlementLoadPay,
  type SettlementMoneyInputs,
} from '../services/settlementMath';
import { formatDateOnly, formatLocalDate, tryParseDateOnlyLocal } from '../utils/dateOnly';
import {
  getISOWeekParts,
  getDateOfISOWeek,
  shiftISOWeekKey,
  currentISOWeekKey,
} from '../utils/isoWeek';
import { canPerformAction } from '../services/rbac';
import { validateSettlementManualEntries, resetSettlementManualEntries, applySettlementPayeeChange, completeAddLoadsToSettlement } from '../services/part2T3d';
import { loadsSpanMultipleWeeks, findPendingSettlementForWeek, settlementWeekFromLoads, isSettlementLocked, getRecoverableOOExpenses, buildSettlementTotals } from '../services/settlementRulesT2';
import { useAuth } from '../context/AuthContext';
import { useTenant } from '../context/TenantContext';
import {
  allocateSettlementToPeriod,
  buildPeriodRepairPatch,
  deriveSettlementPeriodFromLoads,
  settlementHasPeriodMismatch,
} from '../services/settlementPeriod';
import { PaySummary } from '../components/PaySummary';
import SettlementTableActions from '../components/SettlementTableActions';
import { resolveSettlementPeriod } from '../services/settlementPeriodResolver';
import { settlementDisplayNet, getOOSettlementInsuranceExpenses, isLoadEligibleForSettlement, driverLoadPayParts, driverLoadPay, perMileZeroMileLoads } from '../services/settlementRulesT2';
import { getOpenCarry, applyCarryPrompt } from '../services/settlementCarry';

type SettlementType = 'driver' | 'dispatcher';

/** Resolve live loads for a settlement; fall back to embedded settlement.loads stubs. */
function resolveSettlementLoads(
  settlement: Settlement,
  allLoads: Load[]
): Array<Load | { id: string; loadNumber: string; originCity: string; originState: string; destCity: string; destState: string; miles: number; rate: number; grandTotal: number; isStub: true; stubPay: number }> {
  const idSet = new Set<string>();
  if (settlement.loadId) idSet.add(settlement.loadId);
  (settlement.loadIds || []).forEach(id => idSet.add(id));
  (settlement.loads || []).forEach(sl => { if (sl.loadId) idSet.add(sl.loadId); });

  // Reverse lookup: loads that point at this settlement
  allLoads.forEach(l => {
    if (l.settlementId === settlement.id || l.dispatcherSettlementId === settlement.id) {
      idSet.add(l.id);
    }
  });

  const byId = new Map(allLoads.map(l => [l.id, l]));
  const resolved: Array<Load | { id: string; loadNumber: string; originCity: string; originState: string; destCity: string; destState: string; miles: number; rate: number; grandTotal: number; isStub: true; stubPay: number }> = [];

  idSet.forEach(id => {
    const live = byId.get(id);
    if (live) {
      resolved.push(live);
      return;
    }
    const embedded = (settlement.loads || []).find(sl => sl.loadId === id);
    const stubPay = (embedded?.basePay || 0) + (embedded?.detention || 0) + (embedded?.layover || 0) + (embedded?.tonu || 0);
    resolved.push({
      id,
      loadNumber: id.slice(0, 8),
      originCity: '—',
      originState: '',
      destCity: '—',
      destState: '',
      miles: 0,
      rate: 0,
      grandTotal: 0,
      isStub: true,
      stubPay,
    });
  });

  return resolved;
}

const MAX_SETTLEMENT_TABLE_LOAD_BADGES = 3;
const SETTLEMENT_BULK_CONFIRM_THRESHOLD = 25;

/** Delivery/pickup date used for settlement period eligibility (date-only). */
function getLoadSettlementDate(load: {
  deliveryDate?: string;
  pickupDate?: string;
  createdAt?: string;
}): Date | null {
  const raw = load.deliveryDate || load.pickupDate || '';
  if (!raw) return null;
  return tryParseDateOnlyLocal(String(raw).split('T')[0]);
}

function formatSettlementLoadBadges(
  settlementLoads: Array<{ id: string; loadNumber?: string; isStub?: boolean }>
): { visible: typeof settlementLoads; remaining: number } {
  const visible = settlementLoads.slice(0, MAX_SETTLEMENT_TABLE_LOAD_BADGES);
  return { visible, remaining: Math.max(0, settlementLoads.length - visible.length) };
}

/** Loads whose settlement date falls outside the settlement's stored period. */
function findLoadsOutsideSettlementPeriod(
  settlement: Settlement,
  settlementLoads: Array<Load | { id: string; deliveryDate?: string; pickupDate?: string; loadNumber?: string; isStub?: true }>
): Array<{ id: string; loadNumber?: string }> {
  const startRaw = settlement.periodStart || (typeof settlement.period === 'object' ? settlement.period?.start : undefined);
  const endRaw = settlement.periodEnd || (typeof settlement.period === 'object' ? settlement.period?.end : undefined);
  if (!startRaw || !endRaw) return [];
  const start = tryParseDateOnlyLocal(String(startRaw).split('T')[0]);
  const end = tryParseDateOnlyLocal(String(endRaw).split('T')[0]);
  if (!start || !end) return [];

  return settlementLoads.filter(load => {
    if ('isStub' in load && load.isStub) {
      // Prefer embedded snapshot dates when live load is gone
      const embedded = (settlement.loads || []).find(sl => sl.loadId === load.id);
      const d = getLoadSettlementDate(embedded || load);
      if (!d) return true;
      return d < start || d > end;
    }
    const d = getLoadSettlementDate(load);
    if (!d) return true;
    return d < start || d > end;
  }).map(l => ({ id: l.id, loadNumber: l.loadNumber }));
}

/** True when this load is already paid on a settlement of the same type (driver vs dispatcher stay independent). */
function isLoadSettledForType(
  load: Load,
  type: SettlementType,
  allSettlements: Settlement[]
): boolean {
  if (type === 'driver') {
    if (allSettlements.some(s =>
      (s.type === 'driver' || !s.type) &&
      Array.isArray(s.loadIds) &&
      s.loadIds.includes(load.id) &&
      Array.isArray(s.loadIds) &&
      s.loadIds.length > 0 &&
      Number.isFinite(parseFloat(String(s.netPay ?? s.grossPay)))
    )) {
      return true;
    }
    const sid = load.settlementId;
    if (!sid) return false;
    const linked = allSettlements.find(s => s.id === sid);
    return !!(linked && linked.type !== 'dispatcher' &&
      Array.isArray(linked.loadIds) && linked.loadIds.length > 0 &&
      Number.isFinite(parseFloat(String(linked.netPay ?? linked.grossPay))));
  }

  if (allSettlements.some(s =>
    s.type === 'dispatcher' &&
    Array.isArray(s.loadIds) &&
    s.loadIds.includes(load.id) &&
    s.loadIds.length > 0 &&
    Number.isFinite(parseFloat(String(s.netPay ?? s.grossPay)))
  )) {
    return true;
  }
  const dsid = load.dispatcherSettlementId;
  if (!dsid) return false;
  const linked = allSettlements.find(s => s.id === dsid);
  return !!(linked && linked.type === 'dispatcher' &&
    Array.isArray(linked.loadIds) && linked.loadIds.length > 0 &&
    Number.isFinite(parseFloat(String(linked.netPay ?? linked.grossPay))));
}

const Settlements: React.FC = () => {
  const { settlements, drivers, loads, expenses, addSettlement, deleteSettlement, updateSettlement, markSettlementPaid, updateExpense, addLoadsToSettlement, employees } = useTMS();
  const { companyProfile } = useCompany();
  const { user } = useAuth();
  const { isPlatformAdmin } = useTenant();
  const effectiveRole = isPlatformAdmin ? 'admin' : (user?.role || 'viewer');
  const canCreateSettlement = canPerformAction(effectiveRole, 'settlements', 'create');
  const canDeleteSettlement = canPerformAction(effectiveRole, 'settlements', 'delete');
  const [settlementType, setSettlementType] = useState<SettlementType>('driver');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const generateDialogRef = React.useRef<HTMLDivElement>(null);
  useModalKeyboard(isModalOpen, () => setIsModalOpen(false), generateDialogRef);
  const [selectedDriverId, setSelectedDriverId] = useState<string>('');
  const [selectedDispatcherId, setSelectedDispatcherId] = useState<string>('');
  const [selectedWeek, setSelectedWeek] = useState<string>('');
  const [selectedLoads, setSelectedLoads] = useState<string[]>([]);
  const [fuelDeduction, setFuelDeduction] = useState<number>(0);
  const [insuranceDeduction, setInsuranceDeduction] = useState<number>(0);
  useEffect(() => {
    if (settlementType !== 'driver' || !selectedDriverId) return;
    const d = drivers.find(dr => dr.id === selectedDriverId);
    setInsuranceDeduction(d && d.type === 'OwnerOperator' && d.deductionPreferences?.insurance ? Number(d.payment?.weeklyInsurance) || 0 : 0);
  }, [selectedDriverId, settlementType]);
  const [dispatchDeduction, setDispatchDeduction] = useState<number>(0);
  const [advancesDeduction, setAdvancesDeduction] = useState<number>(0);
  const [otherDeduction, setOtherDeduction] = useState<number>(0);
  const formDriver = drivers.find(d => d.id === selectedDriverId);
  const ooDeductions = formDriver?.type === 'OwnerOperator' ? formDriver.deductionPreferences || {} : null;
  const [tonuDeduction, setTonuDeduction] = useState<number>(0);
  const [layoverDeduction, setLayoverDeduction] = useState<number>(0);
  const [detentionDeduction, setDetentionDeduction] = useState<number>(0);
  const [driverFilter, setDriverFilter] = useRememberedState<string>('settlements.driver', '');
  const [statusFilter, setStatusFilter] = useRememberedState<string>('settlements.status', '');
  const [weekFilter, setWeekFilter] = useRememberedState<string>('settlements.week', '');
  /** Weekly = ISO week picker; custom = explicit date range (replaces unrestricted "Show all"). */
  const [periodMode, setPeriodMode] = useState<'week' | 'custom'>('week');
  const [customPeriodStart, setCustomPeriodStart] = useState<string>('');
  const [customPeriodEnd, setCustomPeriodEnd] = useState<string>('');
  const [previewSettlement, setPreviewSettlement] = useState<Settlement | null>(null);

  // Helper functions (defined before useMemo and useEffect)
  const getWeekNumber = (date: Date): number => getISOWeekParts(date).week;

  const getDateOfISOWeekLocal = (week: number, year: number): Date => getDateOfISOWeek(week, year);

  const getWeekStart = (date: Date): Date => {
    const d = new Date(date);
    const day = d.getDay();
    const diff = d.getDate() - day + (day === 0 ? -6 : 1);
    return new Date(d.getFullYear(), d.getMonth(), diff);
  };

  const formatDateRange = (start: Date, end: Date): string => {
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  };

  // Set current ISO week (supports week 53 / ISO week-year)
  useEffect(() => {
    const weekStr = currentISOWeekKey();
    setSelectedWeek(weekStr);
    setWeekFilter(weekStr);
  }, []);

  const changeSelectedWeek = (week: string) => {
    setSelectedWeek(week);
    setSelectedLoads([]);
    // Keep custom range aligned with the week picker when switching weeks in weekly mode
    if (week && periodMode === 'week') {
      try {
        const [year, wk] = week.split('-W');
        const weekStart = getDateOfISOWeek(parseInt(wk, 10), parseInt(year, 10));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        setCustomPeriodStart(formatLocalDate(weekStart));
        setCustomPeriodEnd(formatLocalDate(weekEnd));
      } catch {
        // ignore invalid week keys
      }
    }
  };

  const setPeriodModeSafe = (mode: 'week' | 'custom') => {
    if (mode === 'custom' && selectedWeek && (!customPeriodStart || !customPeriodEnd)) {
      try {
        const [year, wk] = selectedWeek.split('-W');
        const weekStart = getDateOfISOWeek(parseInt(wk, 10), parseInt(year, 10));
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        setCustomPeriodStart(formatLocalDate(weekStart));
        setCustomPeriodEnd(formatLocalDate(weekEnd));
      } catch {
        // ignore
      }
    }
    setPeriodMode(mode);
    setSelectedLoads([]);
  };

  /** Active filter bounds for load eligibility (date-only). */
  const activePeriodBounds = useMemo(() => {
    if (periodMode === 'custom') {
      if (!customPeriodStart || !customPeriodEnd) return null;
      const start = tryParseDateOnlyLocal(customPeriodStart);
      const end = tryParseDateOnlyLocal(customPeriodEnd);
      if (!start || !end || start > end) return null;
      return { start, end };
    }
    if (!selectedWeek) return null;
    try {
      const [year, week] = selectedWeek.split('-W');
      if (!year || !week) return null;
      const weekStart = getDateOfISOWeek(parseInt(week, 10), parseInt(year, 10));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      return {
        start: new Date(weekStart.getFullYear(), weekStart.getMonth(), weekStart.getDate()),
        end: new Date(weekEnd.getFullYear(), weekEnd.getMonth(), weekEnd.getDate()),
      };
    } catch {
      return null;
    }
  }, [periodMode, selectedWeek, customPeriodStart, customPeriodEnd]);

  // Get available loads for selected driver/dispatcher and active period
  const availableLoads = useMemo(() => {
    const currentPayeeId = settlementType === 'driver' ? selectedDriverId : selectedDispatcherId;
    if (!currentPayeeId || !activePeriodBounds) return [];

    try {
      const { start: periodStart, end: periodEnd } = activePeriodBounds;

      // Unpaid delivered loads for this payee within the active period only.
      const dispatcher = settlementType === 'dispatcher'
        ? employees.find(e => e.id === currentPayeeId)
        : null;
      const dispatcherFullName = dispatcher ? `${dispatcher.firstName} ${dispatcher.lastName}`.trim() : '';

      return loads.filter(load => {
        try {
          const isPayee = settlementType === 'driver'
            ? load.driverId === currentPayeeId
            : (
              load.dispatcherId === currentPayeeId ||
              (!!dispatcherFullName && load.dispatcherName === dispatcherFullName)
            );

          if (!isPayee) return false;

          if (!isLoadEligibleForSettlement(load, settlementType)) return false;

          if (isLoadSettledForType(load, settlementType, settlements)) return false;

          const deliveryDateOnly = getLoadSettlementDate(load);
          if (!deliveryDateOnly) return false;

          return deliveryDateOnly >= periodStart && deliveryDateOnly <= periodEnd;
        } catch (error) {
          console.warn('Error processing load:', load.id, error);
          return false;
        }
      });
    } catch (error) {
      console.error('Error calculating available loads:', error);
      return [];
    }
  }, [selectedDriverId, selectedDispatcherId, activePeriodBounds, loads, settlementType, settlements, employees]);

  // Drop selections that are no longer in the visible (filtered) load list
  useEffect(() => {
    const allowed = new Set(availableLoads.map(l => l.id));
    setSelectedLoads(prev => {
      const next = prev.filter(id => allowed.has(id));
      return next.length === prev.length ? prev : next;
    });
  }, [availableLoads]);

  const moneyInputs: SettlementMoneyInputs = useMemo(() => {
    const driver = drivers.find(d => d.id === selectedDriverId);
    return {
      insurance: insuranceDeduction,
      fuel: fuelDeduction,
      dispatch: dispatchDeduction,
      advances: advancesDeduction,
      other: otherDeduction,
      tonu: tonuDeduction,
      layover: layoverDeduction,
      detention: detentionDeduction,
      taxType: driver?.taxType,
      driverType: driver?.type,
      weeklyInsurance: driver?.payment?.weeklyInsurance,
      insuranceEnabled: !!driver && (driver.type === 'OwnerOperator') && !!driver.deductionPreferences?.insurance,
    };
  }, [
      drivers,
      selectedDriverId,
      insuranceDeduction,
      fuelDeduction,
      dispatchDeduction,
      advancesDeduction,
      otherDeduction,
      tonuDeduction,
      layoverDeduction,
      detentionDeduction,
    ]
  );

  /** Resolve per-load earnings used by settlement math (order-independent). */
  const resolveLoadPays = (): { loadPays: SettlementLoadPay[]; totalMiles: number; settlementLoads: Settlement['loads'] } => {
    const selectedLoadsData = availableLoads.filter(load => selectedLoads.includes(load.id));
    const loadPays: SettlementLoadPay[] = [];
    const settlementLoads: NonNullable<Settlement['loads']> = [];
    let totalMiles = 0;

    const snapshotMeta = (load: typeof selectedLoadsData[number]) => ({
      loadNumber: load.loadNumber,
      deliveryDate: load.deliveryDate,
      pickupDate: load.pickupDate,
      originCity: load.originCity,
      originState: load.originState,
      destCity: load.destCity,
      destState: load.destState,
      companyGross: getLoadRevenue(load),
      miles: getLoadMiles(load),
    });

    if (settlementType === 'dispatcher') {
      const dispatcher = employees.find(e => e.id === selectedDispatcherId);
      selectedLoadsData.forEach(load => {
        // Prefer recomputed gross-base commission so locked snapshot matches P&L
        const resolved = resolveDispatcherCommission(load, dispatcher, {
          ignoreStored: true,
        });
        const commission = resolved.amount;
        loadPays.push({ basePay: commission });
        settlementLoads.push({
          loadId: load.id,
          ...snapshotMeta(load),
          basePay: commission,
          detention: 0,
          tonu: 0,
          layover: 0,
          dispatchFee: commission,
          commissionType: resolved.type,
          commissionRate: resolved.rate,
          commissionBase: resolved.base || dispatcher?.commissionBase || 'gross',
        });
        totalMiles += getLoadMiles(load);
      });
      return { loadPays, totalMiles, settlementLoads };
    }

    const driver = drivers.find(d => d.id === selectedDriverId);
    selectedLoadsData.forEach(load => {
      const parts = driverLoadPay(load, driver);
      const basePay = parts.basePay;
      const detentionPay = parts.detention;
      const layoverPay = parts.layover;
      const tonuPay = parts.tonu;

      loadPays.push({
        basePay, detention: detentionPay, layover: layoverPay, tonu: tonuPay,
        lumperReimbursement: load.lumperPaidBy === 'driver' ? getLumperAmount(load) : 0,
      });
      settlementLoads.push({
        loadId: load.id,
        ...snapshotMeta(load),
        basePay,
        detention: detentionPay,
        layover: layoverPay,
        tonu: tonuPay,
        dispatchFee: getLoadDispatcherCommissionAmount(load),
      });
      totalMiles += getLoadMiles(load);
    });

    return { loadPays, totalMiles, settlementLoads };
  };

  // Calculate settlement totals — every money field is a dependency; math is pure.
  const settlementTotals = useMemo(() => {
    const selected = availableLoads.filter(l => selectedLoads.includes(l.id));
    const driver = settlementType === 'driver' ? drivers.find(d => d.id === selectedDriverId) : undefined;
    const dispatcher = settlementType === 'dispatcher' ? employees.find(e => e.id === selectedDispatcherId) : undefined;
    const summaryPeriod = resolveSettlementPeriod({
      periodMode,
      selectedWeek,
      loadDates: selected.map(getLoadSettlementDate).filter((d): d is Date => !!d),
      customStart: customPeriodStart,
      customEnd: customPeriodEnd,
    });
    const carry = driver?.type === 'OwnerOperator' ? getOpenCarry(settlements, driver.id) : { amount: 0, ids: [] };
    const built = buildSettlementTotals({
      type: settlementType,
      driver,
      dispatcher: dispatcher as never,
      loads: selected,
      expenses,
      manualEntries: {
        insurance: insuranceDeduction, fuel: fuelDeduction, dispatch: dispatchDeduction,
        cashAdvance: advancesDeduction, other: otherDeduction,
        tonu: tonuDeduction, layover: layoverDeduction, detention: detentionDeduction,
      },
      taxType: driver?.taxType,
      weeklyInsurance: driver?.payment?.weeklyInsurance,
      insuranceEnabled: !!driver && driver.type === 'OwnerOperator' && !!driver.deductionPreferences?.insurance,
      carryForward: carry.amount,
      carriedFromSettlementIds: carry.ids,
      periodStart: summaryPeriod ? formatLocalDate(summaryPeriod.start) : undefined,
      periodEnd: summaryPeriod ? formatLocalDate(summaryPeriod.end) : undefined,
    });
    return {
      ...built,
      totalMiles: selected.reduce((sum, l) => sum + getLoadMiles(l), 0),
      earningsBreakdown: {
        basePay: built.loads.reduce((sum, l) => sum + (l.basePay || 0), 0),
        detention: built.loads.reduce((sum, l) => sum + (l.detention || 0), 0) + detentionDeduction,
        layover: built.loads.reduce((sum, l) => sum + (l.layover || 0), 0) + layoverDeduction,
        tonu: built.loads.reduce((sum, l) => sum + (l.tonu || 0), 0) + tonuDeduction,
        otherEarnings: 0,
      },
    };
  }, [
    settlementType,
    selectedLoads,
    availableLoads,
    drivers,
    employees,
    selectedDriverId,
    selectedDispatcherId,
    expenses,
    insuranceDeduction,
    fuelDeduction,
    dispatchDeduction,
    advancesDeduction,
    otherDeduction,
    tonuDeduction,
    layoverDeduction,
    detentionDeduction,
    periodMode,
    selectedWeek,
  ]);

  // Update period display (custom mode prefers selected-load date span when available)
  const periodDisplay = useMemo(() => {
    if (periodMode === 'custom') {
      const selectedObjs = availableLoads.filter(l => selectedLoads.includes(l.id));
      const dates = selectedObjs
        .map(getLoadSettlementDate)
        .filter((d): d is Date => !!d)
        .sort((a, b) => a.getTime() - b.getTime());
      if (dates.length > 0) {
        return `${formatDateRange(dates[0], dates[dates.length - 1])} (from selected loads)`;
      }
      if (customPeriodStart && customPeriodEnd) {
        const start = tryParseDateOnlyLocal(customPeriodStart);
        const end = tryParseDateOnlyLocal(customPeriodEnd);
        if (start && end) {
          return formatDateRange(start, end);
        }
      }
      return 'Set a custom date range';
    }
    if (!selectedWeek) return 'Select a week to see the period';
    try {
      const [year, week] = selectedWeek.split('-W');
      if (!year || !week) return 'Select a week to see the period';
      const weekStart = getDateOfISOWeek(parseInt(week), parseInt(year));
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      return formatDateRange(weekStart, weekEnd);
    } catch (error) {
      console.error('Error calculating period display:', error);
      return 'Select a week to see the period';
    }
  }, [periodMode, selectedWeek, customPeriodStart, customPeriodEnd, availableLoads, selectedLoads]);

  /** Settlement period bounds (prefer periodStart/End over createdAt). */
  const getSettlementPeriodBounds = (s: Settlement): { start: Date; end: Date } | null => {
    const startRaw = s.periodStart || (typeof s.period === 'object' ? s.period?.start : undefined);
    const endRaw = s.periodEnd || (typeof s.period === 'object' ? s.period?.end : undefined);
    if (startRaw && endRaw) {
      const start = tryParseDateOnlyLocal(String(startRaw).split('T')[0]);
      const end = tryParseDateOnlyLocal(String(endRaw).split('T')[0]);
      if (start && end) {
        end.setHours(23, 59, 59, 999);
        return { start, end };
      }
    }
    const fallback = s.createdAt || s.date;
    if (!fallback) return null;
    const d = tryParseDateOnlyLocal(String(fallback).split('T')[0]);
    if (!d) return null;
    return { start: d, end: d };
  };

  const periodsOverlap = (aStart: Date, aEnd: Date, bStart: Date, bEnd: Date) =>
    aStart <= bEnd && aEnd >= bStart;

  // Filtered settlements
  const filteredSettlements = useMemo(() => {
    let filtered = settlements;
    
    // Filter by settlement type (driver or dispatcher)
    if (settlementType === 'driver') {
      filtered = filtered.filter(s => s.type !== 'dispatcher' && s.driverId);
    } else if (settlementType === 'dispatcher') {
      filtered = filtered.filter(s => s.type === 'dispatcher' && s.dispatcherId);
    }
    
    // Apply other filters
    if (settlementType === 'driver' && driverFilter) {
      filtered = filtered.filter(s => s.driverId === driverFilter);
    } else if (settlementType === 'dispatcher' && driverFilter) {
      filtered = filtered.filter(s => s.dispatcherId === driverFilter);
    }
    
    if (statusFilter) filtered = filtered.filter(s => s.status === statusFilter);

    if (weekFilter) {
      const [yearStr, weekStr] = weekFilter.split('-W');
      const year = parseInt(yearStr, 10);
      const week = parseInt(weekStr, 10);
      if (Number.isFinite(year) && Number.isFinite(week)) {
        const weekStart = getDateOfISOWeek(week, year);
        weekStart.setHours(0, 0, 0, 0);
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);
        filtered = filtered.filter(s => {
          const bounds = getSettlementPeriodBounds(s);
          if (!bounds) return false;
          return periodsOverlap(bounds.start, bounds.end, weekStart, weekEnd);
        });
      }
    }

    return filtered;
  }, [settlements, settlementType, driverFilter, statusFilter, weekFilter]);

  // Stats — scoped to current settlement type; ignore empty / $NaN shells
  const stats = useMemo(() => {
    const typed = settlements.filter(s =>
      settlementType === 'dispatcher'
        ? s.type === 'dispatcher' && !!s.dispatcherId
        : s.type !== 'dispatcher' && !!s.driverId
    );
    const valid = typed.filter(s => {
      const hasLoads =
        (Array.isArray(s.loadIds) && s.loadIds.length > 0) ||
        (Array.isArray(s.loads) && s.loads.length > 0);
      const net = parseFloat(String(s.netPay));
      const gross = parseFloat(String(s.grossPay));
      return hasLoads && (Number.isFinite(net) || Number.isFinite(gross));
    });
    const now = new Date();
    const weekStart = getWeekStart(now);
    weekStart.setHours(0, 0, 0, 0);
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);
    const safeNet = (s: Settlement) => {
      const n = parseFloat(String(s.netPay));
      return Number.isFinite(n) ? n : 0;
    };
    // This Week = load-date allocated net for loads delivered in the current ISO week
    // (avoids counting full multi-month settlements like ST-2026-1003 as "this week")
    const thisWeekTotal = valid.reduce((sum, s) => {
      const alloc = allocateSettlementToPeriod(s, loads, weekStart, weekEnd);
      return sum + (alloc.inPeriod ? alloc.netShare : 0);
    }, 0);
    const pending = valid.filter(s => s.status === 'pending').length;
    const avgSettlement = valid.length > 0
      ? valid.reduce((sum, s) => sum + safeNet(s), 0) / valid.length
      : 0;

    return {
      thisWeekTotal,
      totalSettlements: valid.length,
      pending,
      avgSettlement,
    };
  }, [settlements, settlementType, loads]);

  // Chart data (scoped to active settlement type) — bucket by settlement period
  const weeklyTrendsData = useMemo(() => {
    const weeklyData: Record<string, { settlements: number; totalAmount: number }> = {};
    const today = new Date();
    const typed = settlements.filter(s =>
      settlementType === 'dispatcher'
        ? s.type === 'dispatcher'
        : s.type !== 'dispatcher'
    );

    for (let i = 7; i >= 0; i--) {
      const weekStart = new Date(today);
      weekStart.setDate(today.getDate() - (i * 7));
      weekStart.setHours(0, 0, 0, 0);
      const weekEnd = new Date(weekStart);
      weekEnd.setDate(weekStart.getDate() + 6);
      weekEnd.setHours(23, 59, 59, 999);
      const weekKey = `${weekStart.getMonth() + 1}/${weekStart.getDate()}`;
      weeklyData[weekKey] = { settlements: 0, totalAmount: 0 };

      typed.forEach(settlement => {
        const alloc = allocateSettlementToPeriod(settlement, loads, weekStart, weekEnd);
        if (!alloc.inPeriod) return;
        weeklyData[weekKey].settlements++;
        weeklyData[weekKey].totalAmount += alloc.netShare;
      });
    }

    return Object.keys(weeklyData).map(week => ({
      name: week,
      settlements: weeklyData[week].settlements,
      amount: weeklyData[week].totalAmount,
    }));
  }, [settlements, settlementType, loads]);

  const statusChartData = useMemo(() => {
    const statusCounts = { Paid: 0, Pending: 0, Processed: 0 };
    settlements
      .filter(s => settlementType === 'dispatcher' ? s.type === 'dispatcher' : s.type !== 'dispatcher')
      .forEach(s => {
        const status = s.status || 'pending';
        if (status === 'paid') statusCounts.Paid++;
        else if (status === 'processed') statusCounts.Processed++;
        else statusCounts.Pending++;
      });
    return Object.keys(statusCounts).map(key => ({
      name: key,
      value: statusCounts[key as keyof typeof statusCounts],
    })).filter(item => item.value > 0);
  }, [settlements, settlementType]);

  const COLORS = ['#10b981', '#f59e0b', '#3b82f6'];

  const nextSettlementNumber = (prefix: 'ST' | 'DSP'): string => {
    const year = new Date().getFullYear();
    const re = new RegExp(`^${prefix}-${year}-(\\d+)$`);
    let max = 1000;
    settlements.forEach(s => {
      const m = (s.settlementNumber || '').match(re);
      if (m) max = Math.max(max, parseInt(m[1], 10));
    });
    return `${prefix}-${year}-${max + 1}`;
  };

  // Generate settlement
  // Generate Settlement problems show inside the dialog, not as a browser pop-up.
  const [generateError, setGenerateError] = useState<string | null>(null);
  const showGenerateError = (message: string) => setGenerateError(message);
  useEffect(() => { setGenerateError(null); }, [isModalOpen, selectedDriverId, selectedDispatcherId, settlementType]);

  const handleGenerateSettlement = async () => {
    setGenerateError(null);
    const currentPayeeId = settlementType === 'driver' ? selectedDriverId : selectedDispatcherId;
    // Only settle loads currently visible in the eligibility list (prevents cross-week ghosts)
    const visibleIds = new Set(availableLoads.map(l => l.id));
    const loadsToSettle = selectedLoads.filter(id => visibleIds.has(id));
    if (loadsToSettle.length !== selectedLoads.length) {
      setSelectedLoads(loadsToSettle);
    }
    if (!currentPayeeId || loadsToSettle.length === 0) {
      showGenerateError(`Please select a ${settlementType} and at least one load in the current filter`);
      return;
    }

    const selectedLoadObjs = loadsToSettle
      .map(id => loads.find(l => l.id === id))
      .filter((l): l is Load => !!l);
    const alreadySettled = selectedLoadObjs.filter(l =>
      isLoadSettledForType(l, settlementType, settlements)
    );
    if (alreadySettled.length > 0) {
      showGenerateError(
        `${alreadySettled.length} selected load(s) are already on a ${settlementType} settlement. ` +
        `Refresh and select unpaid loads only.`
      );
      setSelectedLoads(prev => prev.filter(id => !alreadySettled.some(l => l.id === id) && visibleIds.has(id)));
      return;
    }

    if (settlementType === 'driver') {
      const driver = drivers.find(d => d.id === selectedDriverId);
      if (driver) {
        const pay = resolveDriverPayment(driver);
        if (pay.type === 'per_mile') {
          if (pay.perMileRate <= 0) {
            showGenerateError('This driver has no per-mile rate set. Open Employees and set e.g. $0.65/mi before generating a settlement.');
            return;
          }
          const zeroMileLoads = perMileZeroMileLoads(selectedLoadObjs);
          if (zeroMileLoads.length > 0) {
            showGenerateError(
              `${zeroMileLoads.length} selected load(s) have 0 miles. Per-mile pay cannot be calculated.\n\n` +
              `Add miles on: ${zeroMileLoads.map(l => l.loadNumber).join(', ')}`
            );
            return;
          }
        }
      }
    }

    // Recalculate using only visible selected loads (sync selection first)
    setSelectedLoads(loadsToSettle);
    const { loadPays, totalMiles, settlementLoads } = (() => {
      // Temporarily resolve against loadsToSettle by filtering availableLoads
      const selectedLoadsData = availableLoads.filter(load => loadsToSettle.includes(load.id));
      const loadPaysLocal: SettlementLoadPay[] = [];
      const settlementLoadsLocal: NonNullable<Settlement['loads']> = [];
      let miles = 0;
      const snapshotMeta = (load: typeof selectedLoadsData[number]) => ({
        loadNumber: load.loadNumber,
        deliveryDate: load.deliveryDate,
        pickupDate: load.pickupDate,
        originCity: load.originCity,
        originState: load.originState,
        destCity: load.destCity,
        destState: load.destState,
        companyGross: getLoadRevenue(load),
        miles: getLoadMiles(load),
      });
      if (settlementType === 'dispatcher') {
        const dispatcher = employees.find(e => e.id === selectedDispatcherId);
        selectedLoadsData.forEach(load => {
          const resolved = resolveDispatcherCommission(load, dispatcher, {
            ignoreStored: true,
          });
          const commission = resolved.amount;
          loadPaysLocal.push({ basePay: commission });
          settlementLoadsLocal.push({
            loadId: load.id,
            ...snapshotMeta(load),
            basePay: commission,
            detention: 0,
            tonu: 0,
            layover: 0,
            dispatchFee: commission,
            commissionType: resolved.type,
            commissionRate: resolved.rate,
            commissionBase: resolved.base || dispatcher?.commissionBase || 'gross',
          });
          miles += getLoadMiles(load);
        });
      } else {
        const driver = drivers.find(d => d.id === selectedDriverId);
        selectedLoadsData.forEach(load => {
          let basePay = 0;
          let detentionPay = 0;
          let layoverPay = 0;
          let tonuPay = 0;
          const hasStoredPay =
            (load.driverTotalGross !== undefined && load.driverTotalGross > 0) ||
            (load.driverBasePay !== undefined && load.driverBasePay > 0);
          if (hasStoredPay && load.driverTotalGross !== undefined && load.driverTotalGross > 0) {
            basePay = load.driverTotalGross;
          } else if (hasStoredPay) {
            basePay = load.driverBasePay || 0;
            detentionPay = load.driverDetentionPay || 0;
            layoverPay = load.driverLayoverPay || 0;
            tonuPay = load.tonuFee || 0;
          } else if (driver) {
            // Same split as the save path (TONU pays its fee once).
            const parts = driverLoadPayParts(load, driver);
            basePay = parts.basePay;
            detentionPay = parts.detention;
            layoverPay = parts.layover;
            tonuPay = parts.tonu;
          }
          loadPaysLocal.push({ basePay, detention: detentionPay, layover: layoverPay, tonu: tonuPay });
          settlementLoadsLocal.push({
            loadId: load.id,
            ...snapshotMeta(load),
            basePay,
            detention: detentionPay,
            layover: layoverPay,
            tonu: tonuPay,
            dispatchFee: getLoadDispatcherCommissionAmount(load),
          });
          miles += getLoadMiles(load);
        });
      }
      return { loadPays: loadPaysLocal, totalMiles: miles, settlementLoads: settlementLoadsLocal };
    })();

    const submitInputs: SettlementMoneyInputs = {
      insurance: insuranceDeduction,
      fuel: fuelDeduction,
      dispatch: dispatchDeduction,
      advances: advancesDeduction,
      other: otherDeduction,
      tonu: tonuDeduction,
      layover: layoverDeduction,
      detention: detentionDeduction,
    };
    const payResult = computeSettlementPay(loadPays, submitInputs, {
      includeDriverDeductions: settlementType === 'driver',
    });
    const validation = validateSettlementPay(payResult, submitInputs, {
      includeDriverDeductions: settlementType === 'driver',
      allowNegativeNet: settlementType === 'driver' && drivers.find(d => d.id === selectedDriverId)?.type === 'OwnerOperator',
    });
    if (!validation.valid) {
      showGenerateError(`Cannot save settlement:\n\n${validation.errors.join('\n')}`);
      return;
    }

    if (payResult.grossPay <= 0) {
      showGenerateError(
        settlementType === 'dispatcher'
          ? 'Cannot create a dispatcher settlement with $0 commission. Set the dispatcher commission rate on their employee profile (and/or on each load), then try again.'
          : 'Cannot create a settlement with $0 gross pay. Check driver pay rate and load miles/revenue.'
      );
      return;
    }

    if (!activePeriodBounds) {
      showGenerateError(
        periodMode === 'custom'
          ? 'Set a valid custom date range (start ≤ end) before generating a settlement.'
          : 'Select a settlement week before generating.'
      );
      return;
    }

    // Hard reject: every selected load must fall inside the active period filter
    const outsidePeriod = selectedLoadObjs.filter(load => {
      const d = getLoadSettlementDate(load);
      if (!d) return true;
      return d < activePeriodBounds.start || d > activePeriodBounds.end;
    });
    if (outsidePeriod.length > 0) {
      showGenerateError(
        `Cannot create settlement — ${outsidePeriod.length} selected load(s) fall outside the settlement period ` +
          `(${formatLocalDate(activePeriodBounds.start)} – ${formatLocalDate(activePeriodBounds.end)}):\n\n` +
          outsidePeriod
            .slice(0, 12)
            .map(l => `• ${l.loadNumber} (${l.deliveryDate || l.pickupDate || 'no date'})`)
            .join('\n') +
          (outsidePeriod.length > 12 ? `\n…and ${outsidePeriod.length - 12} more` : '')
      );
      setSelectedLoads(prev => prev.filter(id => !outsidePeriod.some(l => l.id === id)));
      return;
    }

    if (loadsToSettle.length > SETTLEMENT_BULK_CONFIRM_THRESHOLD) {
      const ok = window.confirm(
        `You are about to settle ${loadsToSettle.length} loads in one settlement.\n\n` +
          `Period: ${periodDisplay}\n` +
          `Gross: ${formatCurrency(payResult.grossPay)}\n\n` +
          `Settlements with many loads can distort weekly reports if dates span months. Continue?`
      );
      if (!ok) return;
    }

    const payee = employees.find(e => e.id === currentPayeeId);
    if (!payee) return;

    const settlementNumber = nextSettlementNumber(settlementType === 'driver' ? 'ST' : 'DSP');

    const resolvedPeriod = resolveSettlementPeriod({
      periodMode,
      selectedWeek,
      loadDates: selectedLoadObjs.map(getLoadSettlementDate).filter((d): d is Date => !!d),
      customStart: customPeriodStart,
      customEnd: customPeriodEnd,
    });
    if (!resolvedPeriod) {
      showGenerateError('Selected loads have no delivery/pickup dates — cannot derive a custom settlement period.');
      return;
    }
    const periodStartDate = resolvedPeriod.start;
    const periodEndDate = resolvedPeriod.end;
    const periodDisplaySaved = periodMode === 'custom' ? formatDateRange(periodStartDate, periodEndDate) : periodDisplay;
    const manualCheck = validateSettlementManualEntries({
      insurance: insuranceDeduction, fuel: fuelDeduction, dispatch: dispatchDeduction,
      cashAdvance: advancesDeduction, other: otherDeduction,
      tonu: tonuDeduction, layover: layoverDeduction, detention: detentionDeduction,
    });
    if (!manualCheck.ok) { showGenerateError(manualCheck.error); return; }
    const weekStart = periodStartDate;
    const weekEnd = periodEndDate;

    if (loadsSpanMultipleWeeks(selectedLoadObjs)) {
      showGenerateError('Choose loads from one week.');
      return;
    }
    const selectedDriver = settlementType === 'driver' ? drivers.find(d => d.id === selectedDriverId) : undefined;
    if (selectedDriver && selectedDriver.type === 'Company' && !selectedDriver.taxType && !selectedDriver.payment?.ownerDriver) {
      showGenerateError('Set the tax type (W-2 or 1099) in the driver profile.');
      return;
    }
    const loadWeek = settlementWeekFromLoads(selectedLoadObjs);
    if (loadWeek && currentPayeeId) {
      const existing = findPendingSettlementForWeek(settlements, currentPayeeId, settlementType, loadWeek.start);
      if (existing) {
        const add = window.confirm('A pending settlement already exists for this week. Add these loads to the existing settlement instead?');
        if (add) {
          try {
            await addLoadsToSettlement(existing.id, loadsToSettle);
            alert(`Added ${loadsToSettle.length} load(s) to ${existing.settlementNumber || 'the settlement'}.`);
            completeAddLoadsToSettlement({
              close: () => setIsModalOpen(false),
              clearLoads: () => setSelectedLoads([]),
              clearDriver: () => setSelectedDriverId(''),
              clearDispatcher: () => setSelectedDispatcherId(''),
            });
          } catch (error) {
            alertOnce(error, error instanceof Error ? error.message : 'Failed to add loads to settlement.');
          }
        }
        return;
      }
    }

    const recoveredExpenses = settlementType === 'driver' && selectedDriver && selectedDriver.type === 'OwnerOperator'
      ? getRecoverableOOExpenses(expenses, selectedDriver, weekStart, weekEnd)
      : [];
    const recoveredByType = { fuel: 0, insurance: 0, maintenance: 0, other: 0 };
    recoveredExpenses.forEach(exp => {
      const type = String(exp.type || exp.category || '').toLowerCase();
      if (type === 'fuel') recoveredByType.fuel += exp.amount;
      else if (type === 'insurance') recoveredByType.insurance += exp.amount;
      else if (type.includes('maintenance') || type.includes('repair')) recoveredByType.maintenance += exp.amount;
      else recoveredByType.other += exp.amount;
    });
    const deductions: Settlement['deductions'] = {
      insurance: settlementType === 'driver' ? payResult.deductions.insurance + recoveredByType.insurance : 0,
      fuel: settlementType === 'driver' ? payResult.deductions.fuel + recoveredByType.fuel : 0,
      dispatch: payResult.deductions.dispatch,
      cashAdvance: payResult.deductions.cashAdvance,
      escrow: 0,
      other: payResult.deductions.other + recoveredByType.other,
      repairs: recoveredByType.maintenance || undefined,
    };
    const recoveredTotal = recoveredExpenses.reduce((sum, exp) => sum + exp.amount, 0);
    const finalTotalDeductions = Math.round((payResult.totalDeductions + recoveredTotal + Number.EPSILON) * 100) / 100;
    const finalNetPay = Math.round((payResult.grossPay + payResult.lumperReimbursement - finalTotalDeductions - payResult.taxes.total + Number.EPSILON) * 100) / 100;

    // Link company-paid driver expenses in this settlement period so they are
    // available to downstream reconciliation without silently changing the
    // deductions the user entered above.
    const expenseIds = settlementType === 'driver'
      ? expenses
          .filter(expense => {
            if (expense.driverId !== selectedDriverId) return false;
            if (expense.status !== 'pending' && expense.status !== 'approved') return false;
            if (expense.paidBy !== 'company') return false;
            const expenseDate = tryParseDateOnlyLocal(expense.date || expense.createdAt || '');
            return !!expenseDate && expenseDate >= weekStart && expenseDate <= weekEnd;
          })
          .map(expense => expense.id)
      : [];

    const otherEarnings: Settlement['otherEarnings'] = [];
    if (payResult.manualTonu > 0) {
      otherEarnings.push({ type: 'tonu', description: 'TONU (manual)', amount: payResult.manualTonu });
    }
    if (payResult.manualLayover > 0) {
      otherEarnings.push({ type: 'layover', description: 'Layover (manual)', amount: payResult.manualLayover });
    }
    if (payResult.manualDetention > 0) {
      otherEarnings.push({ type: 'detention', description: 'Detention (manual)', amount: payResult.manualDetention });
    }

    let payType: Settlement['payType'];
    let payRateSnapshot: number | undefined;
    if (settlementType === 'driver') {
      const driver = drivers.find(d => d.id === selectedDriverId);
      if (driver) {
        const resolved = resolveDriverPayment(driver);
        payType = resolved.type;
        if (resolved.type === 'per_mile') payRateSnapshot = resolved.perMileRate;
        else if (resolved.type === 'percentage') payRateSnapshot = resolved.percentageDisplay;
        else if (resolved.type === 'flat_rate') payRateSnapshot = resolved.flatRate;
      }
    } else {
      const dispatcher = employees.find(e => e.id === selectedDispatcherId);
      const rate =
        dispatcher?.dispatcherCommissionRate ||
        dispatcher?.defaultCommissionRate ||
        0;
      const type =
        dispatcher?.dispatcherCommissionType ||
        dispatcher?.defaultCommissionType ||
        'percentage';
      if (rate > 0) {
        payType = type === 'per_mile' ? 'per_mile' : type === 'flat_fee' ? 'flat_rate' : 'percentage';
        payRateSnapshot = rate;
      }
    }

    const carry = selectedDriver?.type === 'OwnerOperator' ? getOpenCarry(settlements, selectedDriver.id) : { amount: 0, ids: [] };
    const built = buildSettlementTotals({
      type: settlementType,
      driver: selectedDriver,
      dispatcher: settlementType === 'dispatcher' ? employees.find(e => e.id === selectedDispatcherId) as never : null,
      loads: selectedLoadObjs,
      expenses,
      manualEntries: {
        insurance: insuranceDeduction, fuel: fuelDeduction, dispatch: dispatchDeduction,
        cashAdvance: advancesDeduction, other: otherDeduction,
        tonu: tonuDeduction, layover: layoverDeduction, detention: detentionDeduction,
      },
      taxType: selectedDriver?.taxType,
      weeklyInsurance: selectedDriver?.payment?.weeklyInsurance,
      insuranceEnabled: !!selectedDriver && selectedDriver.type === 'OwnerOperator' && !!selectedDriver.deductionPreferences?.insurance,
      carryForward: carry.amount,
      carriedFromSettlementIds: carry.ids,
      periodStart: formatLocalDate(weekStart), periodEnd: formatLocalDate(weekEnd),
    });

    let savedNetPay = built.netPay;
    let carryForwardAmount = 0;
    const carryPrompt = applyCarryPrompt(built.netPay, selectedDriver?.type === 'OwnerOperator');
    if (carryPrompt.ask) {
      const ok = window.confirm(`Net is -$${carryPrompt.carry.toFixed(2)}. Save this settlement with $0.00 paid and carry $${carryPrompt.carry.toFixed(2)} to the next settlement?`);
      if (!ok) return;
      savedNetPay = 0;
      carryForwardAmount = carryPrompt.carry;
    }
    const newSettlement: Omit<Settlement, 'id'> = {
      settlementNumber,
      type: settlementType,
      driverId: settlementType === 'driver' ? selectedDriverId : undefined,
      dispatcherId: settlementType === 'dispatcher' ? selectedDispatcherId : undefined,
      driverName: `${payee.firstName} ${payee.lastName}`,
      payType,
      payRateSnapshot,
      loadIds: built.loadIds,
      loads: built.loads,
      expenseIds: built.expenseIds,
      grossPay: built.grossPay,
      lumperReimbursement: built.lumperReimbursement,
      recoveredExpenses: built.recoveredExpenses,
      manualEntries: {
        insurance: insuranceDeduction, fuel: fuelDeduction, dispatch: dispatchDeduction,
        cashAdvance: advancesDeduction, other: otherDeduction,
        tonu: tonuDeduction, layover: layoverDeduction, detention: detentionDeduction,
      },
      taxType: selectedDriver?.taxType,
      taxes: built.taxes,
      deductions: built.deductions,
      otherEarnings: otherEarnings.length > 0 ? otherEarnings : undefined,
      totalDeductions: built.totalDeductions,
      netPay: savedNetPay,
      carryForwardAmount: carryForwardAmount || undefined,
      carriedFromSettlementIds: carry.ids.length ? carry.ids : undefined,
      totalMiles,
      status: 'pending',
      periodStart: built.periodStart || formatLocalDate(weekStart),
      periodEnd: built.periodEnd || formatLocalDate(weekEnd),
      createdAt: new Date().toISOString(),
      period: {
        start: formatLocalDate(weekStart),
        end: formatLocalDate(weekEnd),
        display: periodDisplaySaved,
      }
    };

    try {
      // Atomic create + load links (all-or-nothing)
      const createdSettlementId = await addSettlement(newSettlement, {
        linkLoadIds: loadsToSettle,
        linkAs: settlementType,
      });
      for (const exp of built.recoveredExpenses) {
        await updateExpense(exp.expenseId, { settlementId: createdSettlementId });
      }
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Failed to create settlement';
      alertOnce(error, message);
      return;
    }

    setIsModalOpen(false);
    setPeriodMode('week');
    setSelectedDriverId('');
    setSelectedDispatcherId('');
    setSelectedLoads([]);
    setFuelDeduction(0);
    setInsuranceDeduction(0);
    setDispatchDeduction(0);
    setAdvancesDeduction(0);
    setOtherDeduction(0);
    setTonuDeduction(0);
    setLayoverDeduction(0);
    setDetentionDeduction(0);
  };

  // Toggle load selection
  const toggleLoad = (loadId: string) => {
    setSelectedLoads(prev =>
      prev.includes(loadId) ? prev.filter(id => id !== loadId) : [...prev, loadId]
    );
  };

  // Toggle all loads — confirm when selecting a large batch
  const toggleAllLoads = (checked: boolean) => {
    if (checked) {
      const allLoadIds = availableLoads.map(l => l.id);
      if (allLoadIds.length > SETTLEMENT_BULK_CONFIRM_THRESHOLD) {
        const dates = availableLoads
          .map(getLoadSettlementDate)
          .filter((d): d is Date => !!d)
          .sort((a, b) => a.getTime() - b.getTime());
        const span =
          dates.length > 0
            ? `${formatLocalDate(dates[0])} – ${formatLocalDate(dates[dates.length - 1])}`
            : 'unknown date span';
        const ok = window.confirm(
          `Select all ${allLoadIds.length} loads in this period?\n\n` +
            `Date span: ${span}\n\n` +
            `Large settlements can mis-attribute pay across weeks/months. Continue?`
        );
        if (!ok) return;
      }
      setSelectedLoads(allLoadIds);
    } else {
      setSelectedLoads([]);
    }
  };

  const handleAdvanceStatus = (settlement: Settlement) => {
    const status = settlement.status || 'pending';
    const settlementLoads = resolveSettlementLoads(settlement, loads);
    const outside = findLoadsOutsideSettlementPeriod(settlement, settlementLoads);
    if (outside.length > 0 && (status === 'pending' || status === 'processed')) {
      alert(
        `Cannot ${status === 'pending' ? 'process' : 'pay'} ${settlement.settlementNumber || 'this settlement'}:\n\n` +
          `${outside.length} of ${settlementLoads.length} load(s) fall outside the stored period ` +
          `(${settlement.periodStart || '?'} – ${settlement.periodEnd || '?'}).\n\n` +
          `Use “Fix Period from Loads” first, or delete/recreate. Do not process/pay until the period matches.`
      );
      return;
    }
    if (status === 'pending') {
      updateSettlement(settlement.id, { status: 'processed' });
    } else if (status === 'processed') {
      markSettlementPaid(settlement.id);
    }
  };

  /** Migrate a mismatched settlement period to min→max linked load dates (e.g. ST-2026-1003). */
  const handleRepairPeriodFromLoads = (settlement: Settlement) => {
    const bounds = deriveSettlementPeriodFromLoads(settlement, loads);
    if (!bounds) {
      alert('Cannot derive a period — linked loads have no delivery/pickup dates.');
      return;
    }
    const oldLabel =
      (typeof settlement.period === 'object' && settlement.period?.display) ||
      `${settlement.periodStart || '?'} – ${settlement.periodEnd || '?'}`;
    if (
      !window.confirm(
        `Update ${settlement.settlementNumber || 'settlement'} period?\n\n` +
          `Current: ${oldLabel}\n` +
          `From loads: ${bounds.display}\n\n` +
          `This does not change pay amounts — only period attribution for This Week / reports.`
      )
    ) {
      return;
    }
    updateSettlement(settlement.id, buildPeriodRepairPatch(bounds));
  };

  const mismatchedSettlements = useMemo(
    () => settlements.filter(s => settlementHasPeriodMismatch(s, loads)),
    [settlements, loads]
  );

  const handleRepairAllMismatchedPeriods = () => {
    if (mismatchedSettlements.length === 0) {
      alert('No settlements with period mismatches.');
      return;
    }
    const list = mismatchedSettlements
      .map(s => s.settlementNumber || s.id)
      .slice(0, 12)
      .join(', ');
    if (
      !window.confirm(
        `Repair period on ${mismatchedSettlements.length} settlement(s) from linked load dates?\n\n${list}` +
          (mismatchedSettlements.length > 12 ? `\n…and ${mismatchedSettlements.length - 12} more` : '')
      )
    ) {
      return;
    }
    let repaired = 0;
    mismatchedSettlements.forEach(s => {
      const bounds = deriveSettlementPeriodFromLoads(s, loads);
      if (!bounds) return;
      updateSettlement(s.id, buildPeriodRepairPatch(bounds));
      repaired += 1;
    });
    alert(`Repaired period on ${repaired} settlement(s).`);
  };

  // Delete settlement
  const handleDelete = (id: string) => {
    const target = settlements.find(s => s.id === id);
    if (target && isSettlementLocked(target.status)) {
      alert('Processed or paid settlements cannot be deleted.');
      return;
    }
    if (!canDeleteSettlement) {
      alert('You do not have permission to delete settlements.');
      return;
    }
    if (confirm('Are you sure you want to delete this settlement?')) {
      deleteSettlement(id);
    }
  };

  /** Repair $0 dispatcher settlements (e.g. DSP-2026-1002) — unlocks linked loads */
  const zeroDollarDispatcherSettlements = useMemo(
    () =>
      settlements.filter(
        s =>
          s.type === 'dispatcher' &&
          (Number(s.grossPay) || 0) <= 0 &&
          ((s.loadIds && s.loadIds.length > 0) || (s.loads && s.loads.length > 0))
      ),
    [settlements]
  );

  const handleRepairZeroDollarDispatcherSettlements = () => {
    if (!canDeleteSettlement) {
      alert('You do not have permission to repair settlements.');
      return;
    }
    if (zeroDollarDispatcherSettlements.length === 0) {
      alert('No $0 dispatcher settlements found.');
      return;
    }
    const list = zeroDollarDispatcherSettlements
      .map(s => s.settlementNumber || s.id)
      .join(', ');
    if (
      !confirm(
        `Delete ${zeroDollarDispatcherSettlements.length} zero-dollar dispatcher settlement(s) and unlock their loads?\n\n${list}`
      )
    ) {
      return;
    }
    zeroDollarDispatcherSettlements.forEach(s => deleteSettlement(s.id, true));
    alert('Zero-dollar dispatcher settlements removed. Loads are unlocked for recalculation.');
  };

  // Format currency (never show $NaN)
  const formatCurrency = (amount: number): string => {
    const n = typeof amount === 'number' ? amount : parseFloat(String(amount));
    const safe = Number.isFinite(n) ? n : 0;
    return `$${safe.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Get status badge
  const getStatusBadge = (status: string) => {
    const styles = {
      paid: 'bg-green-100 text-green-800',
      processed: 'bg-blue-100 text-blue-800',
      pending: 'bg-yellow-100 text-yellow-800',
    };
    return styles[status as keyof typeof styles] || styles.pending;
  };

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-slate-900">Settlements</h1>
          <p className="text-slate-600 mt-2">Manage {settlementType === 'driver' ? 'driver' : 'dispatcher'} payments and settlements</p>
        </div>
        <div className="flex items-center gap-2">
          {mismatchedSettlements.length > 0 && (
            <button
              type="button"
              onClick={handleRepairAllMismatchedPeriods}
              className="px-4 py-3 rounded-lg border border-red-300 bg-red-50 text-red-900 text-sm font-medium hover:bg-red-100 flex items-center gap-2"
              title="Rewrite stored period from linked load delivery dates"
            >
              <Calendar size={16} />
              Fix {mismatchedSettlements.length} period mismatch
              {mismatchedSettlements.length === 1 ? '' : 'es'}
            </button>
          )}
          {zeroDollarDispatcherSettlements.length > 0 && canDeleteSettlement && (
            <button
              type="button"
              onClick={handleRepairZeroDollarDispatcherSettlements}
              className="px-4 py-3 rounded-lg border border-amber-300 bg-amber-50 text-amber-900 text-sm font-medium hover:bg-amber-100"
            >
              Repair {zeroDollarDispatcherSettlements.length} $0 DSP settlement
              {zeroDollarDispatcherSettlements.length === 1 ? '' : 's'}
            </button>
          )}
          {canCreateSettlement && (
            <button
              onClick={() => {
                setPeriodMode('week');
                setSelectedLoads([]);
                setIsModalOpen(true);
              }}
              className="btn-primary px-6 py-3 rounded-lg flex items-center gap-2"
            >
              <Plus size={18} />
              Generate Settlement
            </button>
          )}
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center">
            <div className="w-8 h-8 bg-green-100 rounded-lg flex items-center justify-center">
              <DollarSign className="text-green-600" size={20} />
            </div>
            <div className="ml-5 flex-1">
              <p className="text-sm font-medium text-slate-500">This Week</p>
              <p className="text-2xl font-semibold text-slate-900">{formatCurrency(stats.thisWeekTotal)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center">
            <div className="w-8 h-8 bg-blue-100 rounded-lg flex items-center justify-center">
              <Users className="text-blue-600" size={20} />
            </div>
            <div className="ml-5 flex-1">
              <p className="text-sm font-medium text-slate-500">Settlements</p>
              <p className="text-2xl font-semibold text-slate-900">{stats.totalSettlements}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center">
            <div className="w-8 h-8 bg-yellow-100 rounded-lg flex items-center justify-center">
              <Clock className="text-yellow-600" size={20} />
            </div>
            <div className="ml-5 flex-1">
              <p className="text-sm font-medium text-slate-500">Pending</p>
              <p className="text-2xl font-semibold text-slate-900">{stats.pending}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center">
            <div className="w-8 h-8 bg-purple-100 rounded-lg flex items-center justify-center">
              <Calculator className="text-purple-600" size={20} />
            </div>
            <div className="ml-5 flex-1">
              <p className="text-sm font-medium text-slate-500">Avg Settlement</p>
              <p className="text-2xl font-semibold text-slate-900">{formatCurrency(stats.avgSettlement)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Weekly Settlement Trends</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height={256}>
              <AreaChart data={weeklyTrendsData}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                <Tooltip />
                <Area type="monotone" dataKey="settlements" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.1} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <h3 className="text-lg font-semibold text-slate-900 mb-4">Payment Status Distribution</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height={256}>
              <PieChart>
                <Pie
                  data={statusChartData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={80}
                  paddingAngle={5}
                  dataKey="value"
                >
                  {statusChartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Settlement Type Toggle */}
      <div className="bg-white rounded-lg p-4 border border-slate-200 shadow-sm">
        <div className="flex gap-2">
          <button
            onClick={() => {
              setSettlementType('driver');
              setDriverFilter('');
              setSelectedDriverId('');
              setSelectedDispatcherId('');
              setSelectedLoads([]);
            }}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              settlementType === 'driver'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Driver Settlements
          </button>
          <button
            onClick={() => {
              setSettlementType('dispatcher');
              setDriverFilter('');
              setSelectedDriverId('');
              setSelectedDispatcherId('');
              setSelectedLoads([]);
            }}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              settlementType === 'dispatcher'
                ? 'bg-blue-600 text-white'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            Dispatcher Settlements
          </button>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">
              {settlementType === 'driver' ? 'Driver' : 'Dispatcher'}
            </label>
            <select
              value={driverFilter}
              onChange={(e) => setDriverFilter(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All {settlementType === 'driver' ? 'Drivers' : 'Dispatchers'}</option>
              {(settlementType === 'driver' ? drivers : employees.filter(e => e.employeeType === 'dispatcher')).map(d => (
                <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Status</label>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="">All Statuses</option>
              <option value="pending">Pending</option>
              <option value="processed">Processed</option>
              <option value="paid">Paid</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-2">Week</label>
            <input
              type="week"
              value={weekFilter}
              onChange={(e) => setWeekFilter(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
          <div className="flex items-end">
            <button
              onClick={() => {
                setDriverFilter('');
                setStatusFilter('');
                setWeekFilter('');
              }}
              className="w-full bg-slate-600 text-white px-4 py-2 rounded-lg hover:bg-slate-700 flex items-center justify-center gap-2"
            >
              <Search size={18} />
              Clear Filters
            </button>
          </div>
        </div>
      </div>

      {/* Settlements Table */}
      <div className="bg-white rounded-lg border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex justify-between items-center">
          <h3 className="text-lg font-semibold text-slate-900">
            {settlementType === 'driver' ? 'Driver' : 'Dispatcher'} Settlements
          </h3>
          <SettlementTableActions rows={filteredSettlements} />
        </div>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Settlement #</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">{settlementType === 'driver' ? 'Driver' : 'Dispatcher'}</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Loads</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Period</th>
                {settlementType === 'driver' && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Miles</th>
                )}
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Gross Pay</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Deductions</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Net Pay</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-slate-200">
              {filteredSettlements.length === 0 ? (
                <tr>
                  <td colSpan={settlementType === 'driver' ? 10 : 9} className="px-6 py-8 text-center text-slate-500">
                    {effectiveRole === 'dispatcher' && settlementType === 'driver' && companyProfile.dispatchersSeeDriverPay === false ? (
                      <p>Driver pay is hidden for dispatchers. An admin can turn it on in Settings: "Dispatchers can see driver pay".</p>
                    ) : canCreateSettlement ? (
                      <p>No {settlementType} settlements found. Click "Generate Settlement" to create one.</p>
                    ) : (
                      <p>No {settlementType} settlements found for this filter.</p>
                    )}
                  </td>
                </tr>
              ) : (
                filteredSettlements.map(settlement => {
                  const payeeId = settlement.driverId || settlement.dispatcherId || '';
                  const payee = employees.find(e => e.id === payeeId);
                  
                  const settlementLoads = resolveSettlementLoads(settlement, loads);
                  const liveLoads = settlementLoads.filter(l => !('isStub' in l && l.isStub));
                  
                  return (
                    <tr key={settlement.id} className="hover:bg-slate-50">
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-slate-900">
                        {settlement.settlementNumber || settlement.id.substring(0, 8)}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{settlement.driverName}</td>
                      <td className="px-6 py-4 text-sm text-slate-600 max-w-[220px]">
                        {settlementLoads.length > 0 ? (
                          <div className="flex flex-wrap gap-1 items-center">
                            {(() => {
                              const { visible, remaining } = formatSettlementLoadBadges(
                                settlementLoads.map(l => ({
                                  id: l.id,
                                  loadNumber: l.loadNumber,
                                  isStub: 'isStub' in l && !!l.isStub,
                                }))
                              );
                              const outsideCount = findLoadsOutsideSettlementPeriod(
                                settlement,
                                settlementLoads
                              ).length;
                              return (
                                <>
                                  <span className="text-xs text-slate-500 mr-1 whitespace-nowrap">
                                    {settlementLoads.length} load{settlementLoads.length === 1 ? '' : 's'}
                                  </span>
                                  {visible.map((load) => (
                                    <span
                                      key={load.id}
                                      className={`px-2 py-0.5 rounded text-xs font-medium whitespace-nowrap ${
                                        load.isStub
                                          ? 'bg-amber-50 text-amber-700'
                                          : 'bg-blue-50 text-blue-700'
                                      }`}
                                    >
                                      {load.loadNumber}
                                    </span>
                                  ))}
                                  {remaining > 0 && (
                                    <span className="px-2 py-0.5 rounded text-xs font-medium bg-slate-100 text-slate-600 whitespace-nowrap">
                                      +{remaining} more
                                    </span>
                                  )}
                                  {outsideCount > 0 && (
                                    <span
                                      className="px-2 py-0.5 rounded text-xs font-medium bg-red-50 text-red-700 whitespace-nowrap"
                                      title={`${outsideCount} load(s) outside stored period — do not process/pay`}
                                    >
                                      Period mismatch
                                    </span>
                                  )}
                                  {liveLoads.length === 0 && (
                                    <span className="text-amber-600 text-xs italic ml-1">(unlinked)</span>
                                  )}
                                </>
                              );
                            })()}
                          </div>
                        ) : (
                          <span className="text-slate-400 italic">No loads</span>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">
                        {(typeof settlement.period === 'object' && settlement.period?.display) || new Date(settlement.createdAt || settlement.date || '').toLocaleDateString()}
                      </td>
                      {settlementType === 'driver' && (
                        <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-500">{settlement.totalMiles || 0}</td>
                      )}
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-900">{formatCurrency(settlement.grossPay)}</td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm text-slate-600">
                        -{formatCurrency((() => {
                          const fromBreakdown = sumStoredDeductions(settlement.deductions as any);
                          if (fromBreakdown > 0) return fromBreakdown;
                          return settlement.totalDeductions || (typeof settlement.deductions === 'number' ? settlement.deductions : 0);
                        })())}
                        {/* So Gross - Deductions - Tax + Lumper = Net on every row */}
                        {Number(settlement.taxes?.total) > 0 && (
                          <div className="text-xs text-slate-500">Tax withheld -{formatCurrency(Number(settlement.taxes?.total))}</div>
                        )}
                        {Number(settlement.lumperReimbursement) > 0 && (
                          <div className="text-xs text-slate-500">Lumper added +{formatCurrency(Number(settlement.lumperReimbursement))}</div>
                        )}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm font-bold text-green-600">
                        {formatCurrency(settlementDisplayNet(settlement))}
                        {(settlement.carryForwardAmount || 0) > 0 && <span className="block text-xs text-amber-700">Carry {formatCurrency(settlement.carryForwardAmount || 0)}</span>}
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <span className={`px-2 py-1 text-xs rounded-full ${getStatusBadge(settlement.status)}`}>
                          {(settlement.status || 'pending').charAt(0).toUpperCase() + (settlement.status || 'pending').slice(1)}
                        </span>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-sm space-x-2">
                        <button 
                          onClick={() => setPreviewSettlement(settlement)}
                          className="text-blue-600 hover:text-blue-800" 
                          title="View Details"
                        >
                          <Eye size={18} />
                        </button>
                        {settlementHasPeriodMismatch(settlement, loads) && (
                          <button
                            type="button"
                            onClick={() => handleRepairPeriodFromLoads(settlement)}
                            className="text-red-600 hover:text-red-800"
                            title="Fix Period from Loads"
                          >
                            <Calendar size={18} />
                          </button>
                        )}
                        {(settlement.status || 'pending') === 'pending' && (
                          <button
                            onClick={() => handleAdvanceStatus(settlement)}
                            className="text-amber-600 hover:text-amber-800"
                            title="Mark Processed"
                          >
                            <Clock size={18} />
                          </button>
                        )}
                        {(settlement.status || 'pending') === 'processed' && (
                          <button
                            onClick={() => handleAdvanceStatus(settlement)}
                            className="text-green-600 hover:text-green-800"
                            title="Mark Paid"
                          >
                            <CheckCircle size={18} />
                          </button>
                        )}
                        <button 
                          onClick={async () => {
                            if (payee) {
                              try {
                                await generateSettlementPDF(settlement, payee, loads, settlements, companyProfile);
                              } catch (error) {
                                console.error('Error generating PDF:', error);
                                alert('Error generating PDF. Please try again.');
                              }
                            } else {
                              alert(`${settlementType === 'driver' ? 'Driver' : 'Dispatcher'} information not found for this settlement.`);
                            }
                          }}
                          className="text-slate-600 hover:text-slate-800" 
                          title="Print PDF"
                        >
                          <Printer size={18} />
                        </button>
                        {!isSettlementLocked(settlement.status) && (
                          <button onClick={() => handleDelete(settlement.id)} className="text-red-600 hover:text-red-800" title="Delete">
                            <Trash2 size={18} />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Generate Settlement Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50" onClick={() => setIsModalOpen(false)}>
          <div ref={generateDialogRef} role="dialog" aria-modal="true" aria-label="Generate settlement" className="bg-white rounded-xl shadow-xl max-w-4xl w-full mx-4 max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200 bg-slate-50 rounded-t-xl">
              <h2 className="text-lg font-semibold text-slate-900">Generate {settlementType === 'driver' ? 'Driver' : 'Dispatcher'} Settlement</h2>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-slate-600 transition-colors">
                <X size={20} />
              </button>
            </div>

            <div className="p-6 space-y-6">
              {/* Settlement Period */}
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
                <h4 className="text-sm font-semibold text-blue-900 mb-3">Settlement Period</h4>
                <div className="flex flex-wrap gap-2 mb-3">
                  <button
                    type="button"
                    onClick={() => setPeriodModeSafe('week')}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                      periodMode === 'week'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-blue-800 border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    Weekly
                  </button>
                  <button
                    type="button"
                    onClick={() => setPeriodModeSafe('custom')}
                    className={`px-3 py-1.5 rounded-lg text-sm font-medium border ${
                      periodMode === 'custom'
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-blue-800 border-blue-300 hover:bg-blue-50'
                    }`}
                  >
                    Custom date range
                  </button>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {periodMode === 'week' ? (
                    <div>
                      <label className="block text-sm font-medium text-blue-800 mb-1">Select Week</label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedWeek) {
                              changeSelectedWeek(shiftISOWeekKey(selectedWeek, -1));
                            }
                          }}
                          className="px-2 py-1 bg-white border border-blue-300 rounded hover:bg-blue-50 text-blue-700"
                          title="Previous Week"
                        >
                          ←
                        </button>
                        <input
                          type="week"
                          value={selectedWeek}
                          onChange={(e) => changeSelectedWeek(e.target.value)}
                          className="flex-1 border border-blue-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (selectedWeek) {
                              changeSelectedWeek(shiftISOWeekKey(selectedWeek, 1));
                            }
                          }}
                          className="px-2 py-1 bg-white border border-blue-300 rounded hover:bg-blue-50 text-blue-700"
                          title="Next Week"
                        >
                          →
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 md:col-span-1">
                      <div>
                        <label htmlFor="settle-from" className="block text-sm font-medium text-blue-800 mb-1">From</label>
                        <input id="settle-from"
                          type="date"
                          value={customPeriodStart}
                          onChange={(e) => {
                            setCustomPeriodStart(e.target.value);
                            setSelectedLoads([]);
                          }}
                          className="w-full border border-blue-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                      <div>
                        <label htmlFor="settle-to" className="block text-sm font-medium text-blue-800 mb-1">To</label>
                        <input id="settle-to"
                          type="date"
                          value={customPeriodEnd}
                          onChange={(e) => {
                            setCustomPeriodEnd(e.target.value);
                            setSelectedLoads([]);
                          }}
                          className="w-full border border-blue-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>
                  )}
                  <div>
                    <label className="block text-sm font-medium text-blue-800 mb-1">
                      {periodMode === 'custom' ? 'Saved period (from selected loads)' : 'Period'}
                    </label>
                    <div className="text-sm text-blue-700 py-2 px-3 bg-white rounded border border-blue-200">
                      {periodDisplay}
                    </div>
                    {periodMode === 'custom' && (
                      <p className="text-xs text-blue-700 mt-1">
                        Only loads delivered in this range are selectable. The settlement period is saved from the earliest/latest selected load dates.
                      </p>
                    )}
                  </div>
                </div>
              </div>

              {/* Payee Selection */}
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-2">
                  Select {settlementType === 'driver' ? 'Driver' : 'Dispatcher'}
                </label>
                <select
                  value={settlementType === 'driver' ? selectedDriverId : selectedDispatcherId}
                  onChange={(e) => applySettlementPayeeChange({
                    type: settlementType,
                    value: e.target.value,
                    setDriver: setSelectedDriverId,
                    setDispatcher: setSelectedDispatcherId,
                    setLoads: setSelectedLoads,
                    manualSetters: {
                      insurance: setInsuranceDeduction, fuel: setFuelDeduction, dispatch: setDispatchDeduction,
                      cashAdvance: setAdvancesDeduction, other: setOtherDeduction,
                      tonu: setTonuDeduction, layover: setLayoverDeduction, detention: setDetentionDeduction,
                    },
                  })}
                  className="w-full border border-slate-300 rounded-lg px-3 py-2 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="">Select a {settlementType === 'driver' ? 'driver' : 'dispatcher'}...</option>
                  {(settlementType === 'driver' ? drivers : employees.filter(e => e.employeeType === 'dispatcher')).map(p => {
                    const driver = settlementType === 'driver' ? (p as typeof drivers[number]) : null;
                    const rateLabel = driver ? formatDriverPayRate(driver) : '';
                    const displayName = `${p.firstName} ${p.lastName}${rateLabel && rateLabel !== '—' ? ` (${rateLabel})` : ''}`;
                    return (
                      <option key={p.id} value={p.id}>{displayName}</option>
                    );
                  })}
                </select>
                {settlementType === 'driver' && selectedDriverId && (() => {
                  const selectedDriver = drivers.find(d => d.id === selectedDriverId);
                  if (!selectedDriver) return null;
                  const pay = resolveDriverPayment(selectedDriver);
                  if (pay.type === 'per_mile' && pay.perMileRate > 0) {
                    return (
                      <p className="text-xs text-blue-600 mt-1">
                        <strong>Note:</strong> Paid ${pay.perMileRate.toFixed(2)}/mi × load miles. Accessorials (detention, layover, TONU) are 100% pass-through.
                      </p>
                    );
                  }
                  if (pay.type === 'percentage' && pay.percentageDisplay > 0) {
                    return (
                      <p className="text-xs text-blue-600 mt-1">
                        <strong>Note:</strong> Paid {pay.percentageDisplay.toFixed(pay.percentageDisplay % 1 === 0 ? 0 : 2)}% of linehaul (plus fuel surcharge if checked in the profile); detention 100%.
                      </p>
                    );
                  }
                  return null;
                })()}
              </div>

              {/* Available Loads */}
              {((settlementType === 'driver' && selectedDriverId) || (settlementType === 'dispatcher' && selectedDispatcherId)) && availableLoads.length > 0 && (
                <div>
                  <h4 className="text-lg font-semibold text-slate-900 mb-4">Available Loads</h4>
                  <div className="overflow-x-auto border rounded-lg mb-6">
                    <table className="min-w-full divide-y divide-slate-200">
                      <thead className="bg-slate-50">
                        <tr>
                          <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">
                            <input
                              type="checkbox"
                              checked={selectedLoads.length === availableLoads.length && availableLoads.length > 0}
                              onChange={(e) => toggleAllLoads(e.target.checked)}
                            />
                          </th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Load #</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Date</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Route</th>
                          <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Formula</th>
                          <th className="px-4 py-2 text-right text-xs font-medium text-slate-500 uppercase">Pay Amount</th>
                        </tr>
                      </thead>
                      <tbody className="bg-white divide-y divide-slate-200">
                        {availableLoads.map(load => {
                          let payAmount = 0;
                          let payFormula = '—';

                          if (settlementType === 'dispatcher') {
                            const dispatcher = employees.find(e => e.id === selectedDispatcherId);
                            const resolved = resolveDispatcherCommission(load, dispatcher);
                            payAmount = resolved.amount;
                            payFormula = resolved.formula;
                          } else {
                            const driver = drivers.find(d => d.id === selectedDriverId);
                            const hasStoredPay =
                              (load.driverTotalGross !== undefined && load.driverTotalGross > 0) ||
                              (load.driverBasePay !== undefined && load.driverBasePay > 0);
                            if (hasStoredPay) {
                              const stored = driverLoadPay(load, driver);
                              payAmount = stored.basePay + stored.detention + stored.layover + stored.tonu;
                              payFormula = isTonuLoad(load) ? 'Stored TONU pay' : (load.driverTotalGross ? 'Stored total gross' : 'Stored load pay');
                            } else if (driver) {
                              const pay = resolveDriverPayment(driver);
                              const miles = getLoadMiles(load);
                              const parts = driverLoadPayParts(load, driver);
                              payAmount = parts.basePay + parts.detention + parts.layover + parts.tonu;
                              if (isTonuWithoutStoredPay(load)) {
                                payFormula = driverGetsTonu(driver) ? 'TONU fee + detention/layover' : 'TONU kept by company; detention/layover only';
                              } else if (pay.type === 'per_mile') {
                                payFormula = miles > 0
                                  ? `${miles} mi × $${pay.perMileRate.toFixed(2)}/mi`
                                  : `0 mi × $${pay.perMileRate.toFixed(2)}/mi (set miles on load)`;
                              } else if (pay.type === 'percentage') {
                                payFormula = `Linehaul × ${pay.percentageDisplay.toFixed(2)}% + pass-through`;
                              } else {
                                payFormula = `Flat $${pay.flatRate.toFixed(2)}`;
                              }
                              if (!isTonuWithoutStoredPay(load) && (parts.detention || parts.layover || parts.tonu)) {
                                payFormula += ' + accessorials';
                              }
                            }
                          }
                          
                          return (
                            <tr key={load.id} className="hover:bg-slate-50">
                              <td className="px-4 py-2">
                                <input
                                  type="checkbox"
                                  checked={selectedLoads.includes(load.id)}
                                  onChange={() => toggleLoad(load.id)}
                                  title="Select this load for settlement"
                                />
                              </td>
                              <td className="px-4 py-2 text-sm font-medium">
                                {load.loadNumber}
                              </td>
                              <td className="px-4 py-2 text-sm">{formatDateOnly(load.deliveryDate || load.pickupDate || '')}</td>
                              <td className="px-4 py-2 text-sm">{load.originCity} → {load.destCity}</td>
                              <td className="px-4 py-2 text-xs text-slate-500">{payFormula}</td>
                              <td className="px-4 py-2 text-sm text-right font-semibold">{formatCurrency(payAmount)}</td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Deductions */}
                  <div className="bg-slate-50 p-4 rounded-lg mb-4">
                    <h5 className="font-medium text-slate-700 mb-3">Deductions</h5>
                    {settlementType === 'driver' && (
                      <>
                        <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-4">
                          <div>
                            <label htmlFor="settle-insurance" className="block text-sm text-slate-600 mb-1">Insurance</label>
                            <input id="settle-insurance"
                              type="number"
                              value={insuranceDeduction || ''}
                              disabled={!!ooDeductions && !ooDeductions.insurance}
                              onChange={(e) => setInsuranceDeduction(sanitizeMoneyInput(e.target.value, insuranceDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                            {(() => {
                              const d = drivers.find(dr => dr.id === selectedDriverId);
                              const week = settlementWeekFromLoads(loads.filter(l => selectedLoads.includes(l.id)));
                              if (!d || d.type !== 'OwnerOperator' || !week) return null;
                              const ins = getOOSettlementInsuranceExpenses(expenses, d, week.start, week.end);
                              if (!ins.length) return null;
                              const amount = ins.reduce((sum, e) => sum + (e.amount || 0), 0);
                              return <p className="text-xs text-amber-700 mt-1">Insurance expenses this week: {formatCurrency(amount)} (not deducted; adjust the insurance amount if needed)</p>;
                            })()}
                          </div>
                          <div>
                            <label htmlFor="settle-fuel" className="block text-sm text-slate-600 mb-1">Fuel</label>
                            <input id="settle-fuel"
                              type="number"
                              value={fuelDeduction || ''}
                              disabled={!!ooDeductions && !ooDeductions.fuel}
                              onChange={(e) => setFuelDeduction(sanitizeMoneyInput(e.target.value, fuelDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                          <div>
                            <label htmlFor="settle-dispatch" className="block text-sm text-slate-600 mb-1">Dispatch</label>
                            <input id="settle-dispatch"
                              type="number"
                              value={dispatchDeduction || ''}
                              onChange={(e) => setDispatchDeduction(sanitizeMoneyInput(e.target.value, dispatchDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                          <div>
                            <label htmlFor="settle-advances" className="block text-sm text-slate-600 mb-1">Advances</label>
                            <input id="settle-advances"
                              type="number"
                              value={advancesDeduction || ''}
                              onChange={(e) => setAdvancesDeduction(sanitizeMoneyInput(e.target.value, advancesDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                          <div>
                            <label htmlFor="settle-others" className="block text-sm text-slate-600 mb-1">Others</label>
                            <input id="settle-others"
                              type="number"
                              value={otherDeduction || ''}
                              disabled={!!ooDeductions && !ooDeductions.other}
                              onChange={(e) => setOtherDeduction(sanitizeMoneyInput(e.target.value, otherDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                        </div>
                        <div className="border-t border-slate-300 pt-4">
                          <h6 className="text-sm font-medium text-slate-700 mb-1">Accessorial earnings</h6>
                          <p className="text-xs text-slate-500 mb-3">100% pass-through — added to gross pay, not deductions.</p>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <div>
                              <label htmlFor="settle-tonu" className="block text-sm text-slate-600 mb-1">TONU</label>
                              <input id="settle-tonu"
                                type="number"
                                value={tonuDeduction || ''}
                                onChange={(e) => setTonuDeduction(sanitizeMoneyInput(e.target.value, tonuDeduction))}
                                min="0"
                                step="0.01"
                                className="w-full border rounded px-3 py-2"
                              />
                            </div>
                            <div>
                              <label htmlFor="settle-layover" className="block text-sm text-slate-600 mb-1">Layover</label>
                              <input id="settle-layover"
                                type="number"
                                value={layoverDeduction || ''}
                                onChange={(e) => setLayoverDeduction(sanitizeMoneyInput(e.target.value, layoverDeduction))}
                                min="0"
                                step="0.01"
                                className="w-full border rounded px-3 py-2"
                              />
                            </div>
                            <div>
                              <label htmlFor="settle-detention" className="block text-sm text-slate-600 mb-1">Detention</label>
                              <input id="settle-detention"
                                type="number"
                                value={detentionDeduction || ''}
                                onChange={(e) => setDetentionDeduction(sanitizeMoneyInput(e.target.value, detentionDeduction))}
                                min="0"
                                step="0.01"
                                className="w-full border rounded px-3 py-2"
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                    {settlementType === 'dispatcher' && (
                      <>
                        <div className="grid grid-cols-3 gap-4 mb-4">
                          <div>
                            <label htmlFor="settle-dispatch-2" className="block text-sm text-slate-600 mb-1">Dispatch</label>
                            <input id="settle-dispatch-2"
                              type="number"
                              value={dispatchDeduction || ''}
                              onChange={(e) => setDispatchDeduction(sanitizeMoneyInput(e.target.value, dispatchDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                          <div>
                            <label htmlFor="settle-advances-2" className="block text-sm text-slate-600 mb-1">Advances</label>
                            <input id="settle-advances-2"
                              type="number"
                              value={advancesDeduction || ''}
                              onChange={(e) => setAdvancesDeduction(sanitizeMoneyInput(e.target.value, advancesDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                          <div>
                            <label htmlFor="settle-others-2" className="block text-sm text-slate-600 mb-1">Others</label>
                            <input id="settle-others-2"
                              type="number"
                              value={otherDeduction || ''}
                              onChange={(e) => setOtherDeduction(sanitizeMoneyInput(e.target.value, otherDeduction))}
                              min="0"
                              step="0.01"
                              className="w-full border rounded px-3 py-2"
                            />
                          </div>
                        </div>
                        <div className="border-t border-slate-300 pt-4">
                          <h6 className="text-sm font-medium text-slate-700 mb-1">Accessorial earnings</h6>
                          <p className="text-xs text-slate-500 mb-3">100% pass-through — added to gross pay, not deductions.</p>
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                            <div>
                              <label htmlFor="settle-tonu-2" className="block text-sm text-slate-600 mb-1">TONU</label>
                              <input id="settle-tonu-2"
                                type="number"
                                value={tonuDeduction || ''}
                                onChange={(e) => setTonuDeduction(sanitizeMoneyInput(e.target.value, tonuDeduction))}
                                min="0"
                                step="0.01"
                                className="w-full border rounded px-3 py-2"
                              />
                            </div>
                            <div>
                              <label htmlFor="settle-layover-2" className="block text-sm text-slate-600 mb-1">Layover</label>
                              <input id="settle-layover-2"
                                type="number"
                                value={layoverDeduction || ''}
                                onChange={(e) => setLayoverDeduction(sanitizeMoneyInput(e.target.value, layoverDeduction))}
                                min="0"
                                step="0.01"
                                className="w-full border rounded px-3 py-2"
                              />
                            </div>
                            <div>
                              <label htmlFor="settle-detention-2" className="block text-sm text-slate-600 mb-1">Detention</label>
                              <input id="settle-detention-2"
                                type="number"
                                value={detentionDeduction || ''}
                                onChange={(e) => setDetentionDeduction(sanitizeMoneyInput(e.target.value, detentionDeduction))}
                                min="0"
                                step="0.01"
                                className="w-full border rounded px-3 py-2"
                              />
                            </div>
                          </div>
                        </div>
                      </>
                    )}
                  </div>

                  {/* Totals */}
                  <div className="bg-slate-50 p-6 rounded-xl border border-slate-200">
                    <h4 className="text-sm font-semibold text-slate-700 mb-3">Pay Summary</h4>
                    <PaySummary selectedLoadCount={selectedLoads.length}>
                    <div className="space-y-2">
                      {/* Earnings Breakdown */}
                      {settlementTotals.earningsBreakdown && (
                        <div className="mb-3 pb-3 border-b border-slate-300">
                          <p className="text-xs font-medium text-slate-500 mb-2 uppercase">Earnings Breakdown:</p>
                          <div className="space-y-1.5 text-sm">
                            <div className="flex justify-between text-slate-600">
                              <span>{settlementType === 'dispatcher' ? 'Commission:' : 'Base Pay:'}</span>
                              <span className="font-medium">{formatCurrency(settlementTotals.earningsBreakdown.basePay)}</span>
                            </div>
                            {settlementTotals.earningsBreakdown.detention > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>Detention:</span>
                                <span className="font-medium text-blue-600">{formatCurrency(settlementTotals.earningsBreakdown.detention)}</span>
                              </div>
                            )}
                            {settlementTotals.earningsBreakdown.layover > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>Layover:</span>
                                <span className="font-medium text-blue-600">{formatCurrency(settlementTotals.earningsBreakdown.layover)}</span>
                              </div>
                            )}
                            {settlementTotals.earningsBreakdown.tonu > 0 && (
                              <div className="flex justify-between text-slate-600">
                                <span>TONU:</span>
                                <span className="font-medium text-blue-600">{formatCurrency(settlementTotals.earningsBreakdown.tonu)}</span>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                      {selectedLoads.length > 0 && (settlementTotals.recoveredExpenses || []).length > 0 && (
                        <div className="text-sm text-slate-600 space-y-1 border-t border-slate-200 pt-2" data-testid="recovery-summary">
                          <p className="font-medium text-slate-700">Owner-operator expenses to recover:</p>
                          {(settlementTotals.recoveredExpenses || []).map(r => (
                            <div key={r.expenseId} className="flex justify-between">
                              <span>{r.date || '—'} · {(r.description || 'Expense')}</span>
                              <span>{formatCurrency(r.amount || 0)}</span>
                            </div>
                          ))}
                          <div className="flex justify-between font-medium">
                            <span>Recovery total</span>
                            <span>{formatCurrency((settlementTotals.recoveredExpenses || []).reduce((sum, r) => sum + (r.amount || 0), 0))}</span>
                          </div>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600">
                        <span>Gross Pay:</span>
                        <span className="font-medium">{formatCurrency(settlementTotals.grossPay)}</span>
                      </div>
                      {Number(settlementTotals.deductions?.carryForward || 0) > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>Balance carried from earlier settlement:</span>
                          <span className="font-medium">-{formatCurrency(settlementTotals.deductions.carryForward || 0)}</span>
                        </div>
                      )}
                      {Number(settlementTotals.deductions?.ownerDispatchFee || 0) > 0 && (
                        <div className="flex justify-between text-slate-600">
                          <span>Dispatch fee:</span>
                          <span className="font-medium">-{formatCurrency(settlementTotals.deductions.ownerDispatchFee || 0)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-slate-600">
                        <span>Total Deductions:</span>
                        <span className="font-medium">{formatCurrency(settlementTotals.totalDeductions)}</span>
                      </div>
                      {settlementTotals.taxes.total > 0 && (
                        <div className="text-sm text-slate-600 space-y-1 border-t border-slate-200 pt-2">
                          <div className="flex justify-between"><span>Federal (7.5%)</span><span>{formatCurrency(settlementTotals.taxes.federal)}</span></div>
                          <div className="flex justify-between"><span>State (2%)</span><span>{formatCurrency(settlementTotals.taxes.state)}</span></div>
                          <div className="flex justify-between"><span>Social Security (6.2%)</span><span>{formatCurrency(settlementTotals.taxes.socialSecurity)}</span></div>
                          <div className="flex justify-between"><span>Medicare (1.45%)</span><span>{formatCurrency(settlementTotals.taxes.medicare)}</span></div>
                        </div>
                      )}
                      <div className="flex justify-between items-center pt-2 border-t border-slate-300">
                        <span className="text-xl font-bold text-slate-900">Net Pay:</span>
                        <span className={`text-2xl font-extrabold ${settlementTotals.netPay < 0 ? 'text-red-600' : 'text-green-600'}`}>
                          {formatCurrency(settlementTotals.netPay)}
                        </span>
                      </div>
                      {settlementTotals.netPay < 0 && (
                        <div className={`mt-3 p-3 border rounded-lg text-sm ${settlementType === 'driver' && drivers.find(d => d.id === selectedDriverId)?.type === 'OwnerOperator' ? 'bg-amber-50 border-amber-200 text-amber-900' : 'bg-red-50 border-red-200 text-red-900'}`}>
                          {settlementType === 'driver' && drivers.find(d => d.id === selectedDriverId)?.type === 'OwnerOperator'
                            ? <>Net is -{formatCurrency(Math.abs(settlementTotals.netPay))}. Generate will carry {formatCurrency(Math.abs(settlementTotals.netPay))} to the next settlement.</>
                            : <>Deductions exceed gross by {formatCurrency(settlementTotals.totalDeductions - settlementTotals.grossPay)}. Reduce deductions before generating, save is blocked.</>}
                        </div>
                      )}
                      {settlementTotals.grossPay === 0 && selectedLoads.length > 0 && (
                        <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
                          {settlementType === 'dispatcher' ? (
                            <>Gross is $0 because this dispatcher has no commission type/rate on their employee profile, and loads have no stored commission. Edit the dispatcher under Employees, set Commission Type + Rate, then reload Settlements.</>
                          ) : (
                            <>Gross is $0 because stored driver pay is 0 and recalculation also returned 0 — usually missing miles on a per-mile driver, or no pay rate on the driver profile. Check driver pay settings and load miles.</>
                          )}
                        </div>
                      )}
                    </div>
                    </PaySummary>
                  </div>
                </div>
              )}

              {((settlementType === 'driver' && selectedDriverId) || (settlementType === 'dispatcher' && selectedDispatcherId)) && availableLoads.length === 0 && (
                <div className="text-center py-8">
                  <div className="bg-yellow-50 text-yellow-800 p-4 rounded-lg inline-block max-w-2xl">
                    <p className="font-semibold mb-2">No delivered loads found for this {settlementType === 'driver' ? 'driver' : 'dispatcher'} in the selected period.</p>
                    <p className="text-sm mb-2">To see loads here, they must:</p>
                    <ul className="text-sm text-left list-disc list-inside space-y-1">
                      <li>Be assigned to this {settlementType === 'driver' ? 'driver' : 'dispatcher'}</li>
                      <li>Have status Delivered, Delivered with BOL, Invoiced, Paid, Completed, or TONU (driver settlements)</li>
                      <li>Have a delivery (or pickup) date within the selected week or custom date range</li>
                      <li>Not already be on another {settlementType} settlement</li>
                    </ul>
                    {periodMode === 'week' && (
                      <div className="mt-4">
                        <button
                          type="button"
                          onClick={() => setPeriodModeSafe('custom')}
                          className="btn-primary px-4 py-2 rounded-lg text-sm font-medium"
                        >
                          Use custom date range
                        </button>
                        <p className="text-xs mt-2 text-yellow-700">
                          Custom range still requires dates — there is no unrestricted “show all” bypass.
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {selectedLoads.length > SETTLEMENT_BULK_CONFIRM_THRESHOLD && (
                <div className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-lg text-sm text-amber-900">
                  <strong>{selectedLoads.length} loads selected.</strong> Confirm carefully before generating —
                  large multi-month settlements distort weekly reports.
                </div>
              )}

              {generateError && (
                <div role="alert" className="mb-4 p-3 bg-red-50 border border-red-300 rounded-lg text-sm text-red-700 whitespace-pre-line">
                  {generateError}
                </div>
              )}

              <div className="flex justify-end space-x-3 pt-2">
                <button
                  onClick={() => setIsModalOpen(false)}
                  className="px-6 py-2.5 border border-slate-300 text-slate-700 rounded-lg hover:bg-slate-100 font-medium"
                >
                  Cancel
                </button>
                <button
                  onClick={handleGenerateSettlement}
                  disabled={
                    ((settlementType === 'driver' && !selectedDriverId) || (settlementType === 'dispatcher' && !selectedDispatcherId)) ||
                    selectedLoads.length === 0 ||
                    settlementTotals.grossPay <= 0
                  }
                  className="btn-primary px-6 py-2.5 rounded-lg font-medium disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Generate Settlement
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Settlement Preview Modal */}
      {previewSettlement && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4" onClick={() => setPreviewSettlement(null)}>
          <div 
            className="bg-white rounded-xl shadow-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="sticky top-0 bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold text-slate-900">Settlement Details</h2>
                <p className="text-sm text-slate-500">{previewSettlement.settlementNumber}</p>
              </div>
              <button
                onClick={() => setPreviewSettlement(null)}
                className="p-2 hover:bg-slate-100 rounded-lg transition-colors"
              >
                <X size={20} className="text-slate-500" />
              </button>
            </div>

            {/* Content */}
            <div className="p-6 space-y-6">
              {/* Status & Summary Cards — recompute deductions from breakdown so detail never lies */}
              {(() => {
                const breakdownTotal = sumStoredDeductions(previewSettlement.deductions as any);
                const storedTotal = previewSettlement.totalDeductions ?? 0;
                const displayDeductions = breakdownTotal > 0 ? breakdownTotal : storedTotal;
                const otherEarn = (previewSettlement.otherEarnings || []).reduce((s, e) => s + (e.amount || 0), 0);
                const displayNet = previewSettlement.netPay ?? Math.round(((previewSettlement.grossPay || 0) + (previewSettlement.lumperReimbursement || 0) - displayDeductions - (previewSettlement.taxes?.total || 0) + Number.EPSILON) * 100) / 100;
                const mismatch =
                  breakdownTotal > 0 &&
                  Math.abs(breakdownTotal - storedTotal) > 0.009;
                return (
                  <>
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                      <div className="bg-slate-50 rounded-lg p-4">
                        <p className="text-xs text-slate-500 uppercase font-medium">Status</p>
                        <span className={`inline-block mt-1 px-2 py-1 text-xs rounded-full ${getStatusBadge(previewSettlement.status)}`}>
                          {(previewSettlement.status || 'pending').charAt(0).toUpperCase() + (previewSettlement.status || 'pending').slice(1)}
                        </span>
                      </div>
                      <div className="bg-blue-50 rounded-lg p-4">
                        <p className="text-xs text-blue-600 uppercase font-medium">Gross Pay</p>
                        <p className="text-lg font-bold text-blue-700">${(previewSettlement.grossPay || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-red-50 rounded-lg p-4">
                        <p className="text-xs text-red-600 uppercase font-medium">Deductions</p>
                        <p className="text-lg font-bold text-red-700">-${displayDeductions.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                      </div>
                      <div className="bg-green-50 rounded-lg p-4">
                        <p className="text-xs text-green-600 uppercase font-medium">Net Pay</p>
                        <p className="text-lg font-bold text-green-700">${displayNet.toLocaleString('en-US', { minimumFractionDigits: 2 })}</p>
                      </div>
                    </div>
                    {mismatch && (
                      <div className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-900">
                        Stored totalDeductions was ${storedTotal.toFixed(2)} but breakdown sums to ${breakdownTotal.toFixed(2)}.
                        Showing the breakdown total. Delete and regenerate this settlement to persist corrected totals.
                      </div>
                    )}
                    {otherEarn > 0 && (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 text-sm text-blue-900">
                        Includes ${otherEarn.toFixed(2)} accessorial earnings (TONU / layover / detention) in gross.
                      </div>
                    )}
                    {(previewSettlement.lumperReimbursement || 0) > 0 && (
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-sm text-emerald-900">
                        Lumper reimbursement: ${(previewSettlement.lumperReimbursement || 0).toFixed(2)} (not taxed, added to net).
                      </div>
                    )}
                    {(previewSettlement.taxes?.total || 0) > 0 && (
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-sm text-slate-800 space-y-1">
                        <div className="flex justify-between"><span>Federal Tax</span><span>${(previewSettlement.taxes.federal || 0).toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>State Tax</span><span>${(previewSettlement.taxes.state || 0).toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Social Security</span><span>${(previewSettlement.taxes.socialSecurity || 0).toFixed(2)}</span></div>
                        <div className="flex justify-between"><span>Medicare</span><span>${(previewSettlement.taxes.medicare || 0).toFixed(2)}</span></div>
                      </div>
                    )}
                  </>
                );
              })()}

              {/* Payee & Period Info */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700 uppercase flex items-center gap-2">
                    <Users size={16} />
                    Payee Information
                  </h3>
                  <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                    {(() => {
                      const payee = previewSettlement.driverId 
                        ? drivers.find(d => d.id === previewSettlement.driverId)
                        : employees.find(e => e.id === previewSettlement.dispatcherId);
                      return payee ? (
                        <>
                          <p className="font-medium text-slate-900">{payee.firstName} {payee.lastName}</p>
                          <p className="text-sm text-slate-500">
                            {previewSettlement.driverId ? 'Driver' : 'Dispatcher'} • 
                            Pay Rate: {previewSettlement.driverId
                              ? formatDriverPayRate(payee as any)
                              : (payee.defaultCommissionRate != null
                                  ? `${payee.defaultCommissionType === 'per_mile' ? `$${payee.defaultCommissionRate}/mi` : payee.defaultCommissionType === 'flat_fee' ? `$${payee.defaultCommissionRate}` : `${payee.defaultCommissionRate}%`}`
                                  : '—')}
                          </p>
                        </>
                      ) : (
                        <p className="text-slate-500">Payee information not found</p>
                      );
                    })()}
                  </div>
                </div>
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700 uppercase flex items-center gap-2">
                    <Calendar size={16} />
                    Period
                  </h3>
                  <div className="bg-slate-50 rounded-lg p-4 space-y-2">
                    <p className="font-medium text-slate-900">
                      {previewSettlement.periodStart && previewSettlement.periodEnd
                        ? `${formatDateOnly(previewSettlement.periodStart)} - ${formatDateOnly(previewSettlement.periodEnd)}`
                        : previewSettlement.weekNumber
                          ? `Week ${previewSettlement.weekNumber}`
                          : previewSettlement.date
                            ? formatDateOnly(previewSettlement.date)
                            : 'N/A'}
                    </p>
                    <p className="text-sm text-slate-500">
                      Created: {previewSettlement.createdAt ? formatDateOnly(previewSettlement.createdAt) : 'N/A'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Deductions Breakdown */}
              {previewSettlement.deductions && Object.keys(previewSettlement.deductions).length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700 uppercase">Deductions Breakdown</h3>
                  <div className="bg-red-50 rounded-lg p-4">
                    <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                      {Object.entries(previewSettlement.deductions)
                        .filter(([key]) => !['tonu', 'layover', 'detention'].includes(key))
                        .map(([key, value]) => (
                        value && Number(value) > 0 ? (
                          <div key={key} className="flex justify-between">
                            <span className="text-sm text-slate-600 capitalize">
                              {key === 'cashAdvance' ? 'Advances' : key.replace(/([A-Z])/g, ' $1').trim()}:
                            </span>
                            <span className="text-sm font-medium text-red-600">-${Number(value).toFixed(2)}</span>
                          </div>
                        ) : null
                      ))}
                    </div>
                    <div className="mt-3 pt-3 border-t border-red-200 flex justify-between text-sm font-semibold text-red-800">
                      <span>Breakdown total</span>
                      <span>-${sumStoredDeductions(previewSettlement.deductions as any).toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              )}

              {previewSettlement.otherEarnings && previewSettlement.otherEarnings.length > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700 uppercase">Accessorial Earnings</h3>
                  <div className="bg-blue-50 rounded-lg p-4 grid grid-cols-2 md:grid-cols-3 gap-4">
                    {previewSettlement.otherEarnings.map((earn, idx) => (
                      <div key={`${earn.type}-${idx}`} className="flex justify-between">
                        <span className="text-sm text-slate-600 capitalize">{earn.description || earn.type}:</span>
                        <span className="text-sm font-medium text-blue-700">+${Number(earn.amount || 0).toFixed(2)}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Loads in Settlement */}
              <div className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-700 uppercase flex items-center gap-2">
                  <Truck size={16} />
                  Loads ({resolveSettlementLoads(previewSettlement, loads).length})
                </h3>
                <div className="border border-slate-200 rounded-lg overflow-hidden">
                  <table className="min-w-full divide-y divide-slate-200">
                    <thead className="bg-slate-50">
                      <tr>
                        <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Load #</th>
                        <th className="px-4 py-2 text-left text-xs font-medium text-slate-500 uppercase">Route</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-slate-500 uppercase">Miles</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-slate-500 uppercase">Rate</th>
                        <th className="px-4 py-2 text-right text-xs font-medium text-slate-500 uppercase">Pay</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {(() => {
                        const settlementLoads = resolveSettlementLoads(previewSettlement, loads);
                        
                        if (settlementLoads.length === 0) {
                          return (
                            <tr>
                              <td colSpan={5} className="px-4 py-4 text-center text-sm text-slate-500">
                                No loads found for this settlement
                              </td>
                            </tr>
                          );
                        }

                        return settlementLoads.map(load => {
                          const isStub = 'isStub' in load && load.isStub;
                          const payee = previewSettlement.driverId 
                            ? drivers.find(d => d.id === previewSettlement.driverId)
                            : employees.find(e => e.id === previewSettlement.dispatcherId);
                          const driverPay = isStub
                            ? (load as any).stubPay || 0
                            : previewSettlement.type === 'dispatcher' && payee
                              ? resolveDispatcherCommission(load as Load, payee as any, { ignoreStored: true }).amount
                              : payee
                                ? calculateDriverPay(load as Load, payee as any)
                                : 0;
                          const route = isStub
                            ? 'Load record unavailable'
                            : `${load.originCity}, ${load.originState} → ${load.destCity}, ${load.destState}`;
                          
                          return (
                            <tr key={load.id} className="hover:bg-slate-50">
                              <td className="px-4 py-3 text-sm font-medium text-blue-600">{load.loadNumber}</td>
                              <td className="px-4 py-3 text-sm text-slate-600">
                                {isStub ? (
                                  <span className="text-amber-600 italic">{route}</span>
                                ) : (
                                  <div className="flex items-center gap-1">
                                    <MapPin size={12} className="text-green-500" />
                                    {load.originCity}, {load.originState}
                                    <span className="text-slate-400 mx-1">→</span>
                                    <MapPin size={12} className="text-red-500" />
                                    {load.destCity}, {load.destState}
                                  </div>
                                )}
                              </td>
                              <td className="px-4 py-3 text-sm text-slate-600 text-right">{getLoadMiles(load as Load).toLocaleString()}</td>
                              <td className="px-4 py-3 text-sm text-slate-600 text-right">${((load as Load).grandTotal || (load as Load).rate || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                              <td className="px-4 py-3 text-sm font-medium text-green-600 text-right">${driverPay.toLocaleString('en-US', { minimumFractionDigits: 2 })}</td>
                            </tr>
                          );
                        });
                      })()}
                    </tbody>
                    <tfoot className="bg-slate-100">
                      <tr>
                        <td colSpan={2} className="px-4 py-3 text-sm font-medium text-slate-700">Total</td>
                        <td className="px-4 py-3 text-sm font-medium text-slate-700 text-right">
                          {(previewSettlement.totalMiles || 0).toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-sm font-medium text-slate-700 text-right">
                          ${resolveSettlementLoads(previewSettlement, loads)
                              .reduce((sum, l) => sum + ((l as Load).grandTotal || (l as Load).rate || 0), 0)
                              .toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                        <td className="px-4 py-3 text-sm font-bold text-green-700 text-right">
                          ${(previewSettlement.grossPay || 0).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </div>

              {/* Notes */}
              {previewSettlement.notes && (
                <div className="space-y-3">
                  <h3 className="text-sm font-semibold text-slate-700 uppercase">Notes</h3>
                  <div className="bg-slate-50 rounded-lg p-4">
                    <p className="text-sm text-slate-600">{previewSettlement.notes}</p>
                  </div>
                </div>
              )}
            </div>

            {/* Footer Actions */}
            <div className="sticky bottom-0 bg-white border-t border-slate-200 px-6 py-4 flex justify-end gap-3">
              <button
                onClick={() => setPreviewSettlement(null)}
                className="px-4 py-2 text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
              >
                Close
              </button>
              <button
                onClick={async () => {
                  const payee = previewSettlement.driverId 
                    ? drivers.find(d => d.id === previewSettlement.driverId)
                    : employees.find(e => e.id === previewSettlement.dispatcherId);
                  if (payee) {
                    try {
                      await generateSettlementPDF(previewSettlement, payee, loads, settlements, companyProfile);
                    } catch (error) {
                      console.error('Error generating PDF:', error);
                      alert('Error generating PDF. Please try again.');
                    }
                  }
                }}
                className="btn-primary px-4 py-2 rounded-lg flex items-center gap-2"
              >
                <Printer size={16} />
                Print PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Settlements;
