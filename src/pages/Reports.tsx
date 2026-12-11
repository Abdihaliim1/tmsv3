import React, { useState, useMemo } from 'react';
import { DollarSign, MapPin, Package, TrendingUp, Download, Printer, ArrowUp, ArrowDown } from 'lucide-react';
import { useTMS } from '../context/TMSContext';
import { useCompany } from '../context/CompanyContext';
import { rowsToCsv } from '../services/dataSafety';
import { LoadStatus } from '../types';
import { calculateCompanyRevenue } from '../services/utils';
import {
  calculateDriverPay,
  getLoadMiles,
  getLoadRevenue,
  getReportingRevenue,
  getLumperCostForLoad,
  isRevenueLoadStatus,
  calculateFactoringAccrual,
  calculateAccruedDriverPay,
  calculateAccruedDispatcherCommission,
  isCompanyRecognizedExpense,
  calculateTruckPaymentsForPeriod,
  getLumperAmount,
  calculatePeriodFinancials,
  getLoadBusinessDate,
} from '../services/businessLogic';
import { buildReportExpenseTotals, finalReportExpenses } from '../services/reportExpenseTotals';
import { tryParseDateOnlyLocal } from '../utils/dateOnly';
import { allocateSettlementToPeriod } from '../services/settlementPeriod';
import { getOpenCarry } from '../services/settlementCarry';
import {
  AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend
} from 'recharts';

type TabType = 'overview' | 'revenue' | 'expenses' | 'drivers' | 'customers' | 'brokers' | 'lanes' | 'dispatchers';
type PeriodType = 'current_month' | 'last_month' | 'current_quarter' | 'current_year' | 'all_time' | 'custom_month' | 'custom_range';

const Reports: React.FC = () => {
  const { loads, drivers, employees, invoices, settlements, expenses, factoringCompanies, trucks } = useTMS();
  const { companyProfile } = useCompany();
  const [currentTab, setCurrentTab] = useState<TabType>('overview');
  const [reportPeriod, setReportPeriod] = useState<PeriodType>('current_month');
  const [customMonth, setCustomMonth] = useState(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
  });
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');

  // Get date range based on period
  const getDateRange = (period: PeriodType): { start: Date | null; end: Date } => {
    const now = new Date();
    let start: Date | null = null;
    let end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);

    switch (period) {
      case 'current_month':
        start = new Date(now.getFullYear(), now.getMonth(), 1);
        end = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
        break;
      case 'last_month':
        start = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        end = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        break;
      case 'current_quarter': {
        const currentQuarter = Math.floor(now.getMonth() / 3);
        start = new Date(now.getFullYear(), currentQuarter * 3, 1);
        break;
      }
      case 'current_year':
        start = new Date(now.getFullYear(), 0, 1);
        break;
      case 'all_time':
        start = null;
        break;
      case 'custom_month': {
        const [y, m] = customMonth.split('-').map(Number);
        start = new Date(y, m - 1, 1);
        end = new Date(y, m, 0, 23, 59, 59, 999);
        break;
      }
      case 'custom_range': {
        if (customStart) start = tryParseDateOnlyLocal(customStart) || new Date(NaN);
        if (customEnd) {
          end = tryParseDateOnlyLocal(customEnd) || new Date(NaN);
          end.setHours(23, 59, 59, 999);
        }
        break;
      }
    }

    return { start, end };
  };

  const getPreviousDateRange = (period: PeriodType): { start: Date; end: Date } | null => {
    const now = new Date();
    switch (period) {
      case 'current_month':
        return {
          start: new Date(now.getFullYear(), now.getMonth() - 1, 1),
          end: new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999),
        };
      case 'last_month':
        return {
          start: new Date(now.getFullYear(), now.getMonth() - 2, 1),
          end: new Date(now.getFullYear(), now.getMonth() - 1, 0, 23, 59, 59, 999),
        };
      case 'current_quarter': {
        const q = Math.floor(now.getMonth() / 3);
        const prevQ = q === 0 ? 3 : q - 1;
        const year = q === 0 ? now.getFullYear() - 1 : now.getFullYear();
        return {
          start: new Date(year, prevQ * 3, 1),
          end: new Date(year, prevQ * 3 + 3, 0, 23, 59, 59, 999),
        };
      }
      case 'current_year':
        return {
          start: new Date(now.getFullYear() - 1, 0, 1),
          end: new Date(now.getFullYear() - 1, 11, 31, 23, 59, 59, 999),
        };
      case 'custom_month': {
        const [y, m] = customMonth.split('-').map(Number);
        return {
          start: new Date(y, m - 2, 1),
          end: new Date(y, m - 1, 0, 23, 59, 59, 999),
        };
      }
      case 'custom_range': {
        if (!customStart) return null;
        const start = tryParseDateOnlyLocal(customStart);
        if (!start) return null;
        const end = customEnd ? tryParseDateOnlyLocal(customEnd) : new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
        if (!end) return null;
        end.setHours(23, 59, 59, 999);
        const dayMs = 24 * 60 * 60 * 1000;
        const spanDays = Math.max(1, Math.round((end.getTime() - start.getTime()) / dayMs) + 1);
        const prevEnd = new Date(start.getTime() - dayMs);
        prevEnd.setHours(23, 59, 59, 999);
        const prevStart = new Date(prevEnd.getTime() - (spanDays - 1) * dayMs);
        prevStart.setHours(0, 0, 0, 0);
        return { start: prevStart, end: prevEnd };
      }
      default:
        return null;
    }
  };

  const isInPeriod = (raw: Date | string | null | undefined, start: Date | null, end: Date): boolean => {
    const date = typeof raw === 'string' ? tryParseDateOnlyLocal(raw) : raw;
    if (!date) return false;
    if (!start) return date <= end;
    return date >= start && date <= end;
  };

  // Filter data by period
  const { start: periodStart, end: periodEnd } = getDateRange(reportPeriod);
  const filteredLoads = useMemo(() => {
    if (!periodStart) {
      return loads.filter(load => getLoadBusinessDate(load) !== null);
    }
    return loads.filter(load =>
      isInPeriod(getLoadBusinessDate(load), periodStart, periodEnd)
    );
  }, [loads, periodStart, periodEnd]);

  // Filter settlements by the delivery dates of their loads, NOT by settlement creation date
  // Settlements are payment records and can be created later or in advance
  // Revenue is based on when loads were delivered, not when settlements were created
  const filteredSettlements = useMemo(() => {
    if (!periodStart) return settlements;
    return settlements.filter(settlement => {
      // Get all load IDs from this settlement
      const settlementLoadIds: string[] = [];
      if (settlement.loadId) {
        settlementLoadIds.push(settlement.loadId);
      }
      if (settlement.loadIds && settlement.loadIds.length > 0) {
        settlementLoadIds.push(...settlement.loadIds);
      }
      if (settlement.loads && settlement.loads.length > 0) {
        settlement.loads.forEach(loadItem => {
          if (loadItem.loadId && !settlementLoadIds.includes(loadItem.loadId)) {
            settlementLoadIds.push(loadItem.loadId);
          }
        });
      }

      // Check if ANY of the loads in this settlement were delivered in the period
      // If no loads found, exclude this settlement (can't determine period)
      if (settlementLoadIds.length === 0) {
        return false;
      }

      // Find the loads and check their delivery dates
      const settlementLoads = loads.filter(l => settlementLoadIds.includes(l.id));
      if (settlementLoads.length === 0) {
        return false; // Loads not found, exclude settlement
      }

      // Include settlement if ANY of its loads were delivered in the period
      return settlementLoads.some(load =>
        isInPeriod(getLoadBusinessDate(load), periodStart, periodEnd)
      );
    });
  }, [settlements, loads, periodStart, periodEnd]);

  const filteredExpenses = useMemo(() => {
    if (!periodStart) {
      return expenses.filter(expense => {
        const date = tryParseDateOnlyLocal(expense.date || expense.createdAt || '');
        return !!date && date <= periodEnd;
      });
    }
    return expenses.filter(expense =>
      isInPeriod(expense.date || expense.createdAt || '', periodStart, periodEnd)
    );
  }, [expenses, periodStart, periodEnd]);

  // Calculate report data
  const reportData = useMemo(() => {
    // Delivered through paid all count as revenue loads
    const revenueLoads = filteredLoads.filter(l => isRevenueLoadStatus(l.status));

    // Calculate revenue by driver type
    let companyDriverRevenue = 0;
    let ownerOperatorRevenue = 0;

    revenueLoads.forEach(load => {
      const grossAmount = getReportingRevenue(load);
      if (load.driverId) {
        const driver = drivers.find(d => d.id === load.driverId);
        if (driver) {
          const companyRevenue = calculateCompanyRevenue(grossAmount, driver);
          if (driver.type === 'OwnerOperator') {
            ownerOperatorRevenue += grossAmount; // Full revenue for O/O
          } else {
            companyDriverRevenue += companyRevenue;
          }
        } else {
          companyDriverRevenue += grossAmount;
        }
      } else {
        companyDriverRevenue += grossAmount;
      }
    });

    const totalRevenue = companyDriverRevenue + ownerOperatorRevenue;

    // Total miles
    const totalMiles = revenueLoads.reduce((sum, l) => sum + getLoadMiles(l), 0);

    // Loads completed
    const loadsCompleted = revenueLoads.length;

    // Driver pay breakdown
    // IMPORTANT: Only count settlements where ALL loads were delivered in the period
    // Settlement creation date does NOT matter - only load delivery dates matter
    const accrued = calculateAccruedDriverPay(revenueLoads, filteredSettlements, drivers);
    let companyDriverPay = 0;
    let ownerOperatorPay = 0;
    const ownerAsDriverPay = 0;
    const isEstimated = accrued.isEstimated;

    // Split accrued total by driver type for overview breakdown cards
    revenueLoads.forEach(load => {
      if (!load.driverId) return;
      const driver = drivers.find(d => d.id === load.driverId);
      if (!driver) return;
      const share = calculateDriverPay(load, driver);
      // Prefer settlement line when present (same helper already used for total)
      if (driver.type === 'OwnerOperator') ownerOperatorPay += share;
      else companyDriverPay += share;
    });
    // Prefer accrued total for profit (authoritative); keep type split proportional if needed
    const typeSplit = companyDriverPay + ownerOperatorPay;
    if (typeSplit > 0 && Math.abs(typeSplit - accrued.total) > 0.02) {
      const scale = accrued.total / typeSplit;
      companyDriverPay = Math.round(companyDriverPay * scale * 100) / 100;
      ownerOperatorPay = Math.round(ownerOperatorPay * scale * 100) / 100;
    } else if (typeSplit === 0) {
      companyDriverPay = accrued.total;
    }

    const totalDriverPay = accrued.total;

    // Calculate real expenses from expense data
    // CRITICAL: Only include expenses that affect company P&L
    // EXCLUDE: O/O pass-through expenses (fuel, insurance, tolls charged to O/O)
    const companyExpenses = filteredExpenses.filter(exp =>
      isCompanyRecognizedExpense(exp, drivers)
    );

    const truckPayments = calculateTruckPaymentsForPeriod(trucks || [], periodStart || new Date(0), periodEnd);
    const reportExpenseTotals = buildReportExpenseTotals({ companyExpenses, truckPayments, revenueLoads, expenses, factoringFees: calculateFactoringAccrual(revenueLoads, invoices, factoringCompanies, { accrueUnfactored: companyProfile.factorAllLoads !== false }).total });
    const companyPaidLumper = reportExpenseTotals.lumper;
    const totalExpenses = reportExpenseTotals.total;
    
    // Comprehensive expense breakdown matching user specification
    const expenseBreakdown: Record<string, number> = {
      // Fuel expenses (company-paid only)
      fuel: companyExpenses.filter(e => e.type === 'fuel' || e.category === 'fuel').reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Insurance expenses (only if paidBy === 'company')
      // Note: Insurance paid by driver is NOT included here (it's a driver deduction)
      insurance: companyExpenses.filter(e => {
        const isInsurance = e.type === 'insurance' || e.category === 'insurance';
        const isCompanyPaid = !e.paidBy || e.paidBy === 'company' || e.paidBy === 'tracked_only';
        return isInsurance && isCompanyPaid;
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Maintenance and repairs (company-paid only)
      maintenance: companyExpenses.filter(e => {
        const type = (e.type || '').toLowerCase();
        const category = (e.category || '').toLowerCase();
        return type.includes('maintenance') || type.includes('repair') || 
               category.includes('maintenance') || category.includes('repair');
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Permits and licenses (IRP, IFTA, UCR, etc.)
      permits: companyExpenses.filter(e => {
        const type = (e.type || '').toLowerCase();
        const category = (e.category || '').toLowerCase();
        const description = (e.description || '').toLowerCase();
        return type === 'permit' || category === 'permit' || 
               description.includes('permit') || description.includes('irp') || 
               description.includes('ifta') || description.includes('ucr') ||
               description.includes('license');
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // ELD service (only if company pays)
      eld: companyExpenses.filter(e => {
        const type = (e.type || '').toLowerCase();
        const category = (e.category || '').toLowerCase();
        const description = (e.description || '').toLowerCase();
        return type === 'eld' || category === 'eld' || 
               description.includes('eld') || description.includes('electronic logging');
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Office expenses (rent, utilities, software, accounting, legal, marketing)
      office: companyExpenses.filter(e => {
        const type = (e.type || '').toLowerCase();
        const description = (e.description || '').toLowerCase();
        return type === 'other' && (
          description.includes('office') || description.includes('rent') ||
          description.includes('software') || description.includes('subscription') ||
          description.includes('accounting') || description.includes('legal') ||
          description.includes('marketing') || description.includes('utility') ||
          description.includes('utilities')
        );
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Parking and tolls (company-paid only)
      parkingTolls: companyExpenses.filter(e => {
        const type = (e.type || '').toLowerCase();
        const category = (e.category || '').toLowerCase();
        return type === 'toll' || category === 'toll' || 
               type === 'parking' || category === 'parking';
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Truck payments (lease/loan payments - would come from trucks data)
      truckPayments,
      lumper: companyPaidLumper,
      
      // Other expenses (everything else that's company-paid)
      other: companyExpenses.filter(e => {
        const type = (e.type || '').toLowerCase();
        const category = (e.category || '').toLowerCase();
        const description = (e.description || '').toLowerCase();
        // Exclude already categorized expenses
        return !(
          type === 'fuel' || category === 'fuel' ||
          type === 'insurance' || category === 'insurance' ||
          type === 'maintenance' || category === 'maintenance' ||
          type.includes('repair') || category.includes('repair') ||
          type === 'permit' || category === 'permit' ||
          type === 'eld' || category === 'eld' ||
          type === 'toll' || category === 'toll' ||
          type === 'parking' || category === 'parking' ||
          description.includes('permit') || description.includes('irp') ||
          description.includes('ifta') || description.includes('ucr') ||
          description.includes('eld') || description.includes('electronic logging') ||
          description.includes('office') || description.includes('rent') ||
          description.includes('software') || description.includes('subscription') ||
          description.includes('accounting') || description.includes('legal') ||
          description.includes('marketing') || description.includes('utility')
        );
      }).reduce((sum, e) => sum + (e.amount || 0), 0),
      
      // Factoring Fees and Dispatch Fees (will be calculated later)
      factoringFees: 0,
      dispatchFees: 0,
    };

    // Note: dispatcherCost, netProfit, and profitMargin will be calculated after dispatcherReports is defined

    // Monthly revenue keyed by YYYY-MM so cross-year periods don't merge months
    const monthShort = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const monthlyRevenueMap: Record<string, number> = {};
    revenueLoads.forEach(load => {
      const date = getLoadBusinessDate(load);
      if (!date) return;
      const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
      monthlyRevenueMap[key] = (monthlyRevenueMap[key] || 0) + getReportingRevenue(load);
    });
    const monthlyKeys = Object.keys(monthlyRevenueMap).sort();
    const monthlyRevenue = {
      labels: monthlyKeys.map(k => {
        const [year, mo] = k.split('-');
        return `${monthShort[Number(mo) - 1]} ${year}`;
      }),
      values: monthlyKeys.map(k => monthlyRevenueMap[k]),
      keys: monthlyKeys,
    };

    // Load status distribution
    const statusCounts = {
      delivered: filteredLoads.filter(l => l.status === LoadStatus.Delivered || l.status === LoadStatus.Completed).length,
      in_transit: filteredLoads.filter(l => l.status === LoadStatus.InTransit).length,
      available: filteredLoads.filter(l => l.status === LoadStatus.Available).length,
      cancelled: filteredLoads.filter(l => l.status === LoadStatus.Cancelled).length,
    };

    // Customer analysis
    const customerRevenue: Record<string, { name: string; revenue: number; loads: number }> = {};
    revenueLoads.forEach(load => {
      const customerName = load.customerName || load.brokerName || 'Unknown Customer';
      const customerKey = load.customerId || customerName;
      if (!customerRevenue[customerKey]) {
          customerRevenue[customerKey] = { name: customerName, revenue: 0, loads: 0 };
        }
      customerRevenue[customerKey].revenue += getReportingRevenue(load);
      customerRevenue[customerKey].loads += 1;
    });

    const topCustomers = Object.entries(customerRevenue)
      .map(([id, data]) => ({ id, ...data }))
      .sort((a, b) => b.revenue - a.revenue)
      .slice(0, 10);

    // Revenue by Broker
    const revenueByBroker: Record<string, number> = {};
    revenueLoads.forEach(load => {
      const brokerName = load.brokerName || load.customerName || 'Unknown';
      revenueByBroker[brokerName] = (revenueByBroker[brokerName] || 0) + getReportingRevenue(load);
    });

    // Revenue by Lane (Origin-Destination)
    const revenueByLane: Record<string, number> = {};
    revenueLoads.forEach(load => {
      const lane = `${load.originCity || ''}, ${load.originState || ''} → ${load.destCity || ''}, ${load.destState || ''}`;
      if (lane.trim() !== '→') {
        revenueByLane[lane] = (revenueByLane[lane] || 0) + (load.grandTotal || load.rate || 0);
      }
    });

    // Driver-specific reports (revenue vs pay broken out)
    const driverReports: Record<string, {
      loadsCompleted: number;
      milesCompleted: number;
      revenue: number;
      calculatedPay: number;
      settledPay: number;
      unsettledPay: number;
      loadsSettled: number;
      carriedOpen: number;
      hasSettlementNet: boolean;
      deductions: number;
      netPay: number;
      driverName: string;
    }> = {};
    revenueLoads.forEach(load => {
      if (load.driverId && load.driverName) {
        if (!driverReports[load.driverId]) {
          driverReports[load.driverId] = {
            loadsCompleted: 0,
            milesCompleted: 0,
            revenue: 0,
            calculatedPay: 0,
            settledPay: 0,
            unsettledPay: 0,
            loadsSettled: 0,
            carriedOpen: 0,
            hasSettlementNet: false,
            deductions: 0,
            netPay: 0,
            driverName: load.driverName,
          };
        }
        const driver = drivers.find(d => d.id === load.driverId);
        const pay = calculateDriverPay(load, driver);
        const settled = !!(load.settlementId);
        driverReports[load.driverId].loadsCompleted += 1;
        driverReports[load.driverId].milesCompleted += getLoadMiles(load);
        driverReports[load.driverId].revenue += getReportingRevenue(load);
        driverReports[load.driverId].calculatedPay += pay;
        if (settled) {
          driverReports[load.driverId].settledPay += pay;
          driverReports[load.driverId].loadsSettled += 1;
        } else {
          driverReports[load.driverId].unsettledPay += pay;
        }
      }
    });
    // Overlay settlement net/deductions allocated by load dates in this period
    // (never repeat full settlement.netPay across months for multi-period settlements)
    if (periodStart && periodEnd) {
      filteredSettlements.forEach(settlement => {
        if (!settlement.driverId || !driverReports[settlement.driverId]) return;
        const alloc = allocateSettlementToPeriod(settlement, loads, periodStart, periodEnd);
        if (!alloc.inPeriod) return;
        driverReports[settlement.driverId].deductions += alloc.deductionsShare;
        driverReports[settlement.driverId].netPay += alloc.netShare;
        driverReports[settlement.driverId].hasSettlementNet = true;
      });
    }
    Object.entries(driverReports).forEach(([driverId, report]) => {
      report.carriedOpen = getOpenCarry(settlements, driverId).amount;
    });
    Object.values(driverReports).forEach(report => {
      // Fallback only when no settlement net was found; a carried settlement really paid $0.
      if (!report.hasSettlementNet && report.netPay === 0 && report.settledPay > 0) {
        report.netPay = report.settledPay - report.deductions;
      }
    });

    const accruedDispatcher = calculateAccruedDispatcherCommission(
      revenueLoads,
      filteredSettlements,
      employees
    );

    // Dispatcher-specific reports
    const dispatcherReports: Record<string, {
      loadsBooked: number;
      revenueBooked: number;
      commissionEarned: number;
      dispatcherName: string;
    }> = {};
    revenueLoads.forEach(load => {
      if (load.dispatcherId && load.dispatcherName) {
        if (!dispatcherReports[load.dispatcherId]) {
          dispatcherReports[load.dispatcherId] = {
            loadsBooked: 0,
            revenueBooked: 0,
            commissionEarned: 0,
            dispatcherName: load.dispatcherName,
          };
        }
        dispatcherReports[load.dispatcherId].loadsBooked += 1;
        dispatcherReports[load.dispatcherId].revenueBooked += getReportingRevenue(load);
        dispatcherReports[load.dispatcherId].commissionEarned +=
          accruedDispatcher.byLoadId[load.id] || 0;
      }
    });

    const dispatcherCost = accruedDispatcher.total;

    // Match period revenue loads against ALL invoices so historical factored
    // rates are preserved; accrue default % on revenue still awaiting factoring.
    const factoring = calculateFactoringAccrual(revenueLoads, invoices, factoringCompanies, { defaultFeePercent: companyProfile.factoringFeePercent, accrueUnfactored: companyProfile.factorAllLoads !== false });
    const factoringExpenses = factoring.total;

    // Add Factoring Fees and Dispatch Fees to expense breakdown
    expenseBreakdown.factoringFees = factoringExpenses;
    expenseBreakdown.dispatchFees = dispatcherCost;
    
    // Update total expenses to include factoring fees and dispatcher cost
    const totalExpensesWithFees = finalReportExpenses(totalExpenses, factoringExpenses, dispatcherCost);

    // Canonical P&L used by Dashboard/ReportsCombined.
    const canonical = calculatePeriodFinancials({
      loads, expenses, settlements, invoices, factoringCompanies, drivers, employees,
      trucks: trucks || [], defaultFactoringFeePercent: companyProfile.factoringFeePercent,
      accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false,
      periodStart: periodStart || new Date(0), periodEnd,
    });
    const netProfit = canonical.netProfit;
    const profitMargin = canonical.revenue > 0 ? ((netProfit / canonical.revenue) * 100) : 0;

    return {
      revenue: canonical.revenue,
      revenueBreakdown: { companyDriver: companyDriverRevenue, ownerOperator: ownerOperatorRevenue },
      miles: totalMiles,
      loads: loadsCompleted,
      driverPay: totalDriverPay,
      driverPayBreakdown: { companyDriver: companyDriverPay, ownerOperator: ownerOperatorPay, ownerAsDriver: ownerAsDriverPay },
      driverPayEstimated: isEstimated,
      expenses: totalExpensesWithFees,
      expenseBreakdown,
      netProfit,
      profitMargin,
      monthlyRevenue,
      loadStatus: { labels: Object.keys(statusCounts), values: Object.values(statusCounts) },
      customers: topCustomers,
      // New reporting fields
      revenueByBroker,
      revenueByLane,
      driverReports,
      dispatcherReports,
      dispatcherCost,
      factoringExpenses,
      factoringActualFees: factoring.actualFees,
      factoringAccruedFees: factoring.accruedFees,
      factoredRevenue: factoring.factoredRevenue,
      unfactoredRevenue: factoring.unfactoredRevenue,
      factoringCoveragePercent: factoring.coveragePercent,
      factoringCoverageTargetPercent: factoring.coverageTargetPercent,
      factoringBelowCoverageTarget: factoring.belowCoverageTarget,
      factoringDefaultPercent: factoring.defaultFeePercent,
    };
  }, [filteredLoads, filteredSettlements, filteredExpenses, drivers, employees, settlements, loads, invoices, factoringCompanies, trucks, companyProfile.factoringFeePercent, periodStart, periodEnd, companyProfile.factorAllLoads]);

  const revenueChangePct = useMemo(() => {
    const prev = getPreviousDateRange(reportPeriod);
    if (!prev) return null;
    const prevRevenue = loads
      .filter(l => isRevenueLoadStatus(l.status))
      .filter(l => isInPeriod(l.deliveryDate || l.pickupDate || '', prev.start, prev.end))
      .reduce((sum, l) => sum + getLoadRevenue(l), 0);
    if (prevRevenue <= 0) return null;
    return ((reportData.revenue - prevRevenue) / prevRevenue) * 100;
  }, [loads, reportPeriod, reportData.revenue]);

  // Format currency
  const formatCurrency = (amount: number): string => {
    return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  // Export CSV
  const handleExport = () => {
    const data = reportData;
    let csvContent = '';
    let filename = '';
    const date = new Date().toISOString().split('T')[0];

    switch (currentTab) {
      case 'overview': {
        filename = `overview-report-${date}.csv`;
        csvContent = rowsToCsv([
          ['Metric', 'Amount'],
          ['Total Revenue', formatCurrency(data.revenue)],
          ['Total Miles', data.miles],
          ['Loads Completed', data.loads],
          ['Total Driver Pay', formatCurrency(data.driverPay)],
          ['Dispatcher Commission', formatCurrency(data.dispatcherCost || data.expenseBreakdown?.dispatchFees || 0)],
          ['Factoring Fees (Actual + Accrued)', formatCurrency(data.factoringExpenses || data.expenseBreakdown?.factoringFees || 0)],
          ['Factoring Fees Actual', formatCurrency(data.factoringActualFees || 0)],
          ['Factoring Fees Accrued', formatCurrency(data.factoringAccruedFees || 0)],
          ['Factored Revenue', formatCurrency(data.factoredRevenue || 0)],
          ['Unfactored Revenue', formatCurrency(data.unfactoredRevenue || 0)],
          ['Factoring Coverage %', `${(data.factoringCoveragePercent ?? 0).toFixed(2)}%`],
          ['Total Expenses', formatCurrency(data.expenses)],
          ['Net Profit', formatCurrency(data.netProfit)],
          ['Profit Margin', `${data.profitMargin.toFixed(1)}%`],
        ]);
        break;
      }
      case 'revenue':
        filename = `revenue-report-${date}.csv`;
        csvContent = rowsToCsv([
          ['Month', 'Revenue'],
          ...data.monthlyRevenue.labels.map((label, i) => [label, formatCurrency(data.monthlyRevenue.values[i])]),
        ]);
        break;
      default:
        filename = `report-${date}.csv`;
        csvContent = rowsToCsv([['Message'], ['No data available']]);
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const COLORS = ['#10b981', '#3b82f6', '#f59e0b', '#ef4444'];

  return (
    <div className="p-6 lg:p-8 max-w-[1600px] mx-auto space-y-6">
      {/* Header */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6">
        <div className="flex justify-between items-center mb-4">
          <div>
            <h1 className="text-3xl font-bold text-slate-900">Business Reports</h1>
            <p className="text-slate-600 mt-1">Comprehensive financial and operational analytics</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={reportPeriod}
              onChange={(e) => setReportPeriod(e.target.value as PeriodType)}
              className="px-4 py-2 border border-slate-300 rounded-lg focus:ring-2 focus:ring-blue-500 bg-white"
            >
              <option value="current_month">Current Month</option>
              <option value="last_month">Last Month</option>
              <option value="custom_month">Select Month…</option>
              <option value="custom_range">Custom Date Range</option>
              <option value="current_quarter">Current Quarter</option>
              <option value="current_year">Current Year</option>
              <option value="all_time">All Time</option>
            </select>
            {reportPeriod === 'custom_month' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="px-2 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                  onClick={() => {
                    const [y, m] = customMonth.split('-').map(Number);
                    const d = new Date(y, m - 2, 1);
                    setCustomMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
                  }}
                >
                  ←
                </button>
                <input
                  type="month"
                  value={customMonth}
                  onChange={(e) => setCustomMonth(e.target.value)}
                  className="px-3 py-2 border border-slate-300 rounded-lg"
                />
                <button
                  type="button"
                  className="px-2 py-2 border rounded-lg text-slate-600 hover:bg-slate-50"
                  onClick={() => {
                    const [y, m] = customMonth.split('-').map(Number);
                    const d = new Date(y, m, 1);
                    setCustomMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
                  }}
                >
                  →
                </button>
              </div>
            )}
            {reportPeriod === 'custom_range' && (
              <div className="flex items-center gap-2">
                <input type="date" value={customStart} onChange={(e) => setCustomStart(e.target.value)} className="px-3 py-2 border rounded-lg" />
                <span className="text-slate-400">to</span>
                <input type="date" value={customEnd} onChange={(e) => setCustomEnd(e.target.value)} className="px-3 py-2 border rounded-lg" />
              </div>
            )}
            <button
              onClick={() => window.print()}
              className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 flex items-center gap-2"
            >
              <Printer size={18} />
              Print
            </button>
            <button
              onClick={handleExport}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 flex items-center gap-2"
            >
              <Download size={18} />
              Export CSV
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <nav className="flex space-x-8 border-b border-slate-200">
          {(['overview', 'revenue', 'expenses', 'drivers', 'customers'] as TabType[]).map(tab => (
            <button
              key={tab}
              onClick={() => setCurrentTab(tab)}
              className={`py-4 px-1 font-medium text-sm transition-colors relative ${
                currentTab === tab
                  ? 'text-blue-600'
                  : 'text-slate-500 hover:text-slate-700'
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
              {currentTab === tab && (
                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-blue-600" />
              )}
            </button>
          ))}
        </nav>
      </div>

      {/* Overview Tab */}
      {currentTab === 'overview' && (
        <div className="space-y-6">
          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg flex items-center justify-center text-white">
                  <DollarSign size={24} />
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-500">Total Revenue</p>
                  <p className="text-2xl font-bold text-slate-900">{formatCurrency(reportData.revenue)}</p>
                </div>
              </div>
              <div className="flex items-center text-sm">
                {revenueChangePct !== null ? (
                  <span className={`flex items-center ${revenueChangePct >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                    {revenueChangePct >= 0 ? <ArrowUp size={14} className="mr-1" /> : <ArrowDown size={14} className="mr-1" />}
                    {revenueChangePct >= 0 ? '+' : ''}{revenueChangePct.toFixed(1)}%
                  </span>
                ) : (
                  <span className="text-slate-400">—</span>
                )}
                <span className="text-slate-500 ml-2">vs previous period</span>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center text-white">
                  <MapPin size={24} />
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-500">Total Miles</p>
                  <p className="text-2xl font-bold text-slate-900">{reportData.miles.toLocaleString()}</p>
                </div>
              </div>
              <div className="flex items-center text-sm">
                <span className="text-blue-600 flex items-center">
                  <Package size={14} className="mr-1" />
                  All loads
                </span>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <div className="flex items-center justify-between mb-2">
                <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center text-white">
                  <Package size={24} />
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-500">Loads Completed</p>
                  <p className="text-2xl font-bold text-slate-900">{reportData.loads}</p>
                </div>
              </div>
              <div className="flex items-center text-sm">
                <span className="text-purple-600 flex items-center">
                  <TrendingUp size={14} className="mr-1" />
                  Delivered
                </span>
              </div>
            </div>

            <div className={`bg-white rounded-lg p-6 border border-slate-200 shadow-sm ${
              reportData.netProfit >= 0 ? 'bg-gradient-to-br from-emerald-50 to-emerald-100' : 'bg-gradient-to-br from-red-50 to-red-100'
            }`}>
              <div className="flex items-center justify-between mb-2">
                <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-white ${
                  reportData.netProfit >= 0 ? 'bg-gradient-to-br from-emerald-500 to-emerald-600' : 'bg-gradient-to-br from-red-500 to-red-600'
                }`}>
                  <TrendingUp size={24} />
                </div>
                <div className="text-right">
                  <p className="text-sm font-medium text-slate-500">Net Profit</p>
                  <p className={`text-2xl font-bold ${reportData.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                    {formatCurrency(reportData.netProfit)}
                  </p>
                </div>
              </div>
              <div className="flex items-center text-sm">
                <span className={`flex items-center ${reportData.netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {reportData.netProfit >= 0 ? <ArrowUp size={14} className="mr-1" /> : <ArrowDown size={14} className="mr-1" />}
                  {reportData.profitMargin.toFixed(1)}%
                </span>
                <span className="text-slate-500 ml-2">margin</span>
              </div>
            </div>
          </div>

          {/* Profit Breakdown */}
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-bold text-slate-900 mb-4">Profit Breakdown</h3>

            {reportData.factoringBelowCoverageTarget && (
              <div
                className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900"
                role="status"
              >
                <p className="font-semibold">Factoring coverage below target</p>
                <p className="mt-1">
                  {formatCurrency(reportData.factoredRevenue || 0)} factored
                  {' '}({(reportData.factoringCoveragePercent ?? 0).toFixed(2)}% of revenue)
                  vs target {(reportData.factoringCoverageTargetPercent ?? 100).toFixed(0)}%.
                  Accruing {(reportData.factoringDefaultPercent ?? 2.5).toFixed(1)}% on{' '}
                  {formatCurrency(reportData.unfactoredRevenue || 0)} awaiting a factoring record
                  ({formatCurrency(reportData.factoringAccruedFees || 0)} estimated).
                  Actual fees use each invoice&apos;s historical rate and are not double-counted.
                </p>
              </div>
            )}

            {/* Revenue Section */}
            <div className="mb-4">
              <div className="flex justify-between items-center py-2 border-b-2 border-emerald-200">
                <span className="text-sm font-semibold text-slate-700">Total Revenue</span>
                <span className="text-lg font-bold text-emerald-600">{formatCurrency(reportData.revenue)}</span>
              </div>
              <div className="pl-4 space-y-1 mt-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Company Driver Loads</span>
                  <span className="text-emerald-600 font-medium">{formatCurrency(reportData.revenueBreakdown.companyDriver)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Owner Operator Loads</span>
                  <span className="text-emerald-600 font-medium">{formatCurrency(reportData.revenueBreakdown.ownerOperator)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Factored Revenue</span>
                  <span className="text-emerald-600 font-medium">{formatCurrency(reportData.factoredRevenue || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">
                    Factoring Coverage
                    {reportData.factoringBelowCoverageTarget ? ' (below 100%)' : ''}
                  </span>
                  <span className={`font-medium ${reportData.factoringBelowCoverageTarget ? 'text-amber-700' : 'text-emerald-600'}`}>
                    {(reportData.factoringCoveragePercent ?? 0).toFixed(2)}%
                  </span>
                </div>
              </div>
            </div>

            {/* Expenses Section */}
            <div className="mb-4">
              <div className="flex justify-between items-center py-2 border-b-2 border-red-200">
                <span className="text-sm font-semibold text-slate-700">Total Expenses</span>
                <span className="text-lg font-bold text-red-600">{formatCurrency(reportData.expenses)}</span>
              </div>
              <div className="pl-4 space-y-1 mt-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Company Truck Fuel</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.fuel || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Company Truck Insurance</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.insurance || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Company Truck Tolls</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.parkingTolls || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Lumper (company and driver paid)</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.lumper || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Truck payments</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.truckPayments || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">
                    Factoring Fees
                    {(reportData.factoringAccruedFees || 0) > 0 ? ' (actual + accrued)' : ''}
                  </span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.factoringFees || 0)}</span>
                </div>
                {(reportData.factoringActualFees || 0) > 0 || (reportData.factoringAccruedFees || 0) > 0 ? (
                  <>
                    <div className="flex justify-between items-center text-xs pl-3">
                      <span className="text-slate-500">Actual (factored invoices)</span>
                      <span className="text-red-500 font-medium">{formatCurrency(reportData.factoringActualFees || 0)}</span>
                    </div>
                    <div className="flex justify-between items-center text-xs pl-3">
                      <span className="text-slate-500">
                        Accrued estimate ({(reportData.factoringDefaultPercent ?? 2.5).toFixed(1)}% on unfactored)
                      </span>
                      <span className="text-red-500 font-medium">{formatCurrency(reportData.factoringAccruedFees || 0)}</span>
                    </div>
                  </>
                ) : null}
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Dispatcher Commission</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.dispatchFees || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Permits</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.permits || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Company Truck Maintenance</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.maintenance || 0)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Other</span>
                  <span className="text-red-600 font-medium">{formatCurrency(reportData.expenseBreakdown.other || 0)}</span>
                </div>
              </div>
            </div>

            {/* Driver Pay Section */}
            <div className="mb-4">
              <div className="flex justify-between items-center py-2 border-b-2 border-blue-200">
                <span className="text-sm font-semibold text-slate-700">Driver Pay</span>
                <span className="text-lg font-bold text-blue-600">
                  {formatCurrency(reportData.driverPay)}
                  {reportData.driverPayEstimated && <span className="text-xs text-yellow-600 font-normal ml-1">(Estimated)</span>}
                </span>
              </div>
              <div className="pl-4 space-y-1 mt-2">
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Company Drivers (Gross Pay)</span>
                  <span className="text-blue-600 font-medium">{formatCurrency(reportData.driverPayBreakdown.companyDriver)}</span>
                </div>
                <div className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">Owner Operators (Gross Pay before deductions)</span>
                  <span className="text-blue-600 font-medium">{formatCurrency(reportData.driverPayBreakdown.ownerOperator)}</span>
                </div>
              </div>
              <div className="mt-3 p-2 bg-blue-50 rounded text-xs text-blue-700 border border-blue-200">
                <strong>Note:</strong> O/O expenses (fuel, insurance, tolls) are pass-through costs recovered from O/O settlements and are <strong>NOT</strong> included in company expenses above.
              </div>
              {reportData.driverPayEstimated && (
                <div className="mt-2 p-2 bg-yellow-50 border border-yellow-200 rounded text-xs text-yellow-800">
                  <span className="flex items-center">
                    <span className="mr-2">ℹ</span>
                    Driver pay is estimated from loads (no settlements found). Create settlements for accurate amounts.
                  </span>
                </div>
              )}
            </div>

            {/* Net Profit */}
            <div className="pt-4 border-t-2 border-slate-300">
              <div className="flex justify-between items-center">
                <span className="text-lg font-bold text-slate-900">Net Profit</span>
                <span className={`text-xl font-bold ${reportData.netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                  {formatCurrency(reportData.netProfit)}
                </span>
              </div>
              <p className="text-sm text-slate-500 mt-1">Revenue - Total Expenses - Driver Pay</p>
            </div>
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold mb-4 text-slate-900">Revenue Trend</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={reportData.monthlyRevenue.labels.map((label, i) => ({
                    name: label,
                    value: reportData.monthlyRevenue.values[i],
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Area type="monotone" dataKey="value" stroke="#3b82f6" fill="#3b82f6" fillOpacity={0.1} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold mb-4 text-slate-900">Load Status Distribution</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={reportData.loadStatus.labels.map((label, i) => ({
                        name: label,
                        value: reportData.loadStatus.values[i],
                      }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {reportData.loadStatus.labels.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Revenue Tab */}
      {currentTab === 'revenue' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold mb-4 text-slate-900">Monthly Revenue</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData.monthlyRevenue.labels.map((label, i) => ({
                    name: label,
                    value: reportData.monthlyRevenue.values[i],
                  }))}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Bar dataKey="value" fill="#3b82f6" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold mb-4 text-slate-900">Revenue by Customer</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={reportData.customers.slice(0, 8)}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} tick={{ fill: '#64748b', fontSize: 10 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Bar dataKey="revenue" fill="#10b981" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Revenue Details Table */}
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Revenue Details</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Period</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Revenue</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Loads</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Miles</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Avg Rate/Mile</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {reportData.monthlyRevenue.keys.map((key, i) => {
                    const revenue = reportData.monthlyRevenue.values[i];
                    const [y, mo] = key.split('-').map(Number);
                    const monthLoadsList = filteredLoads.filter(l => {
                      const date = tryParseDateOnlyLocal(l.deliveryDate || l.pickupDate || '');
                      if (!date) return false;
                      return date.getFullYear() === y && date.getMonth() + 1 === mo && isRevenueLoadStatus(l.status);
                    });
                    const monthLoads = monthLoadsList.length;
                    const monthMiles = monthLoadsList.reduce((sum, l) => sum + getLoadMiles(l), 0);
                    const avgRate = monthMiles > 0 ? revenue / monthMiles : 0;

                    return (
                      <tr key={key} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm font-medium text-slate-900">{reportData.monthlyRevenue.labels[i]}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{formatCurrency(revenue)}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{monthLoads}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{monthMiles.toLocaleString()}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{formatCurrency(avgRate)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Expenses Tab */}
      {currentTab === 'expenses' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold mb-4 text-slate-900">Expense Breakdown</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={Object.entries(reportData.expenseBreakdown)
                        .filter(([_, value]) => value > 0)
                        .map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value }))}
                      cx="50%"
                      cy="50%"
                      innerRadius={60}
                      outerRadius={80}
                      paddingAngle={5}
                      dataKey="value"
                    >
                      {Object.entries(reportData.expenseBreakdown)
                        .filter(([_, value]) => value > 0)
                        .map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                    </Pie>
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
              <h3 className="text-sm font-semibold mb-4 text-slate-900">Expense Trends</h3>
              <div className="h-64">
                <ResponsiveContainer width="100%" height={256}>
                  <AreaChart data={(() => {
                    const now = new Date();
                    const data: { name: string; value: number }[] = [];

                    for (let i = 11; i >= 0; i--) {
                      const date = new Date(now.getFullYear(), now.getMonth() - i, 1);
                      const monthStart = new Date(date.getFullYear(), date.getMonth(), 1);
                      const monthEnd = new Date(date.getFullYear(), date.getMonth() + 1, 0);
                      monthEnd.setHours(23, 59, 59, 999);

                      const monthExpenses = filteredExpenses.filter(exp => {
                        const expDate = tryParseDateOnlyLocal(exp.date || exp.createdAt || '');
                        if (!expDate) return false;
                        return expDate >= monthStart && expDate <= monthEnd;
                      });

                      const monthTotal = monthExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);
                      const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
                      data.push({ name: monthKey, value: monthTotal });
                    }

                    return data;
                  })()}>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                    <XAxis dataKey="name" axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                    <Tooltip formatter={(value: number) => formatCurrency(value)} />
                    <Area type="monotone" dataKey="value" stroke="#ef4444" fill="#ef4444" fillOpacity={0.1} />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Drivers Tab */}
      {currentTab === 'drivers' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-1">Driver Performance Metrics</h3>
            <p className="text-sm text-slate-500 mb-4">Revenue and driver pay earned per driver, in dollars.</p>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                {/* Dollars only, on one scale. Miles and loads are in the table below. */}
                <BarChart data={Object.values(reportData.driverReports || {}).map((report: any) => ({
                  name: report.driverName,
                  revenue: Math.round(report.revenue * 100) / 100,
                  pay: Math.round(report.calculatedPay * 100) / 100,
                }))}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" angle={-45} textAnchor="end" height={100} tick={{ fill: '#64748b', fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} tickFormatter={(v: number) => `$${Math.round(v / 1000)}k`} />
                  <Tooltip formatter={(v: number) => formatCurrency(v)} />
                  <Legend />
                  <Bar dataKey="revenue" fill="#10b981" name="Revenue" />
                  <Bar dataKey="pay" fill="#8b5cf6" name="Driver pay earned" />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Driver Rankings Table */}
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Driver Rankings</h3>
            {(() => {
              const rows = Object.values(reportData.driverReports || {}) as any[];
              const waiting = rows.reduce((s2, r) => s2 + (r.unsettledPay || 0), 0);
              const waitingLoads = rows.reduce((s2, r) => s2 + (r.loadsCompleted - r.loadsSettled), 0);
              return waiting > 0.005 ? (
                <p role="status" className="mb-4 rounded-lg border border-amber-300 bg-amber-50 px-4 py-2 text-sm text-amber-900">
                  {formatCurrency(waiting)} of driver pay ({waitingLoads} loads) has not been put on a settlement yet, so it is not in "Net paid so far".
                  Use Generate Settlement for each week to pay it.
                </p>
              ) : null;
            })()}
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-3 py-3 text-left text-xs font-medium text-slate-500 uppercase">Driver</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Miles</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Revenue</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Earned</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Pay % of revenue</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads settled</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Settled so far</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Not settled yet</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Deductions</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase">Net paid so far</th>
                    <th className="px-3 py-3 text-right text-xs font-medium text-slate-500 uppercase" title="Negative balance owed by the driver, taken from the next settlement">Carried to next</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {Object.values(reportData.driverReports || {}).map((report: any, index) => (
                      <tr key={index} className="hover:bg-slate-50">
                        <td className="px-3 py-3 text-sm font-medium text-slate-900">{report.driverName}</td>
                        <td className="px-3 py-3 text-sm text-slate-900 text-right">{report.loadsCompleted}</td>
                        <td className="px-3 py-3 text-sm text-slate-900 text-right">{report.milesCompleted.toLocaleString()}</td>
                        <td className="px-3 py-3 text-sm text-slate-900 text-right">{formatCurrency(report.revenue)}</td>
                        <td className="px-3 py-3 text-sm text-slate-900 text-right">{formatCurrency(report.calculatedPay)}</td>
                        <td className="px-3 py-3 text-sm text-slate-900 text-right">{report.revenue > 0 ? `${((report.calculatedPay / report.revenue) * 100).toFixed(1)}%` : '-'}</td>
                        <td className={`px-3 py-3 text-sm text-right ${report.loadsSettled < report.loadsCompleted ? 'text-amber-700 font-medium' : 'text-slate-900'}`}>{report.loadsSettled} of {report.loadsCompleted}</td>
                        <td className="px-3 py-3 text-sm text-slate-900 text-right">{formatCurrency(report.settledPay)}</td>
                        <td className={`px-3 py-3 text-sm text-right ${report.unsettledPay > 0.005 ? 'text-amber-700' : 'text-slate-900'}`}>{formatCurrency(report.unsettledPay)}</td>
                        <td className={`px-3 py-3 text-sm text-right ${report.deductions > 0.005 ? 'text-red-600' : 'text-slate-900'}`}>{report.deductions > 0.005 ? `-${formatCurrency(report.deductions)}` : formatCurrency(0)}</td>
                        <td className="px-3 py-3 text-sm font-semibold text-green-700 text-right">{formatCurrency(report.netPay)}</td>
                        <td className={`px-3 py-3 text-sm text-right ${report.carriedOpen > 0.005 ? 'text-amber-700 font-medium' : 'text-slate-900'}`}>{report.carriedOpen > 0.005 ? `-${formatCurrency(report.carriedOpen)}` : formatCurrency(0)}</td>
                      </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Customers Tab */}
      {currentTab === 'customers' && (
        <div className="space-y-6">
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Customer Revenue Analysis</h3>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={reportData.customers.slice(0, 10)}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                  <XAxis dataKey="name" angle={-45} textAnchor="end" height={120} tick={{ fill: '#64748b', fontSize: 10 }} />
                  <YAxis axisLine={false} tickLine={false} tick={{ fill: '#64748b', fontSize: 12 }} />
                  <Tooltip formatter={(value: number) => formatCurrency(value)} />
                  <Bar dataKey="revenue" fill="#10b981" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Top Customers Table */}
          <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
            <h3 className="text-lg font-semibold text-slate-900 mb-4">Top Customers</h3>
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-slate-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Customer</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Revenue</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Loads</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Avg Rate</th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase">Payment Terms</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {reportData.customers.map((customer, index) => {
                    const avgRate = customer.loads > 0 ? customer.revenue / customer.loads : 0;
                    return (
                      <tr key={index} className="hover:bg-slate-50">
                        <td className="px-4 py-3 text-sm font-medium text-slate-900">{customer.name}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{formatCurrency(customer.revenue)}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{customer.loads}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">{formatCurrency(avgRate)}</td>
                        <td className="px-4 py-3 text-sm text-slate-900">Net 30</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Reports;
