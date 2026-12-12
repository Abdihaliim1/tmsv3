import React, { useState, Suspense, lazy, useMemo } from 'react';
import ClosedMonthBadge from '../components/ClosedMonthBadge';
import { monthKeysBetween } from '../services/monthClose';
import { periodPresets, previousPeriod, periodDays, formatPeriodLong, percentChange } from '../services/reportPeriods';
import { useHistoryNav, historyValue } from '../hooks/useHistoryNav';
import {
  BarChart3, DollarSign, Users, Truck, FileText, Calculator, Fuel, MapPin,
  TrendingUp, PieChart, ChevronRight, Building2, ClipboardList, Wrench, FileSpreadsheet,
  Printer, Download, Calendar, RefreshCw, Phone, Star
} from 'lucide-react';
import { useTMS } from '../context/TMSContext';
import { roundMilesToTotal } from '../services/stateMiles';
import { getLoadBusinessDate, getLoadMilesDate } from '../services/businessLogic';
import { useCompany } from '../context/CompanyContext';
import IFTAReportPanel from '../components/IFTAReportPanel';
import { rowsToCsv } from '../services/dataSafety';
import { calculateCompanyRevenue } from '../services/utils';
import { passesFuelApproval } from '../services/fuelApproval';
import { LUMPER_LABEL } from '../services/reportExpenseTotals';
import {
  getLoadMiles,
  getLoadRevenue,
  getReportingRevenue,
  getLoadFsc,
  isRevenueLoadStatus,
  isMilesLoadStatus,
  isFinancialRevenueLoad,
  calculateFactoringAccrual,
  calculateTruckPaymentsForPeriod,
  calculateAccruedDriverPay,
  calculateAccruedDispatcherCommission,
  isCompanyRecognizedExpense,
  getLoadAccessorials,
  calculatePeriodFinancials,
  resolveLoadFactoringFee,
} from '../services/businessLogic';
import { tryParseDateOnlyLocal } from '../utils/dateOnly';
import { sumStateMiles } from '../services/stateMiles';
import { emptyMoveStateMiles } from '../services/emptyMoveMiles';
import { buildUnitOperatingRows } from '../services/unitOperating';
import { formatExpenseCategoryLabel, normalizeExpenseCategory } from '../services/expenseCategory';
import { allocateSettlementToPeriod } from '../services/settlementPeriod';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell
} from 'recharts';

// Lazy load existing report pages
const ReportsPage = lazy(() => import('./Reports'));
const SettlementsPage = lazy(() => import('./Settlements'));

// Loading component
const PageLoader = () => (
  <div className="flex items-center justify-center h-64">
    <div className="text-center">
      <div className="inline-block animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600 mb-2"></div>
      <p className="text-slate-500 text-sm">Loading...</p>
    </div>
  </div>
);


const fmtMoney = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const getFuelGallonsFromExpense = (e: import('../types').Expense): number | null => {
  const ext = e as import('../types').Expense & { quantity?: number };
  const raw = e.gallons ?? ext.quantity;
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) return raw;
  return null;
};

const truckUnitGroup = (
  truckId: string | undefined,
  trucks: import('../types').Truck[],
  fallbackNumber?: string
): { id: string; label: string } => {
  const truck = truckId ? trucks.find(t => t.id === truckId) : undefined;
  const id = truckId || 'unassigned';
  const label = truck?.number || truck?.truckNumber || fallbackNumber || (truckId ? truckId : 'Unassigned');
  return { id, label };
};

/** Shared month picker shell for newly implemented reports */
/** Shared top of a period report: back, title, quick periods, picker, Closed badge and Print. */
const ReportPeriodHeader: React.FC<{
  title: string;
  subtitle: string;
  onBack: () => void;
  quick: Array<{ label: string; active: boolean; onClick: () => void }>;
  closedKeys: string[];
  children: React.ReactNode;
}> = ({ title, subtitle, onBack, quick, closedKeys, children }) => (
  <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <div className="flex flex-wrap items-start justify-between gap-4">
      <div>
        <button type="button" onClick={onBack} className="text-sm text-blue-600 hover:underline mb-1 print:hidden">
          ← Back to reports
        </button>
        <h2 className="text-2xl font-bold text-slate-900 flex items-center gap-2">{title} <ClosedMonthBadge monthKeys={closedKeys} /></h2>
        <p className="text-slate-500 text-sm">{subtitle}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <div className="flex gap-1.5" role="group" aria-label="Quick periods">
          {quick.map(q => (
            <button key={q.label} type="button" aria-pressed={q.active} onClick={q.onClick}
              className={`px-3 py-1.5 rounded-full text-sm border ${q.active ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'}`}>
              {q.label}
            </button>
          ))}
        </div>
        {children}
        <button type="button" onClick={() => window.print()} className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 flex items-center gap-1.5">
          <Printer className="w-4 h-4" />
          Print
        </button>
      </div>
    </div>
  </div>
);

type MonthCtx = { periodStart: Date; periodEnd: Date; month: string; previousStart: Date; previousEnd: Date };

const MonthScopedReportShell: React.FC<{
  title: string;
  subtitle: string;
  onBack: () => void;
  children: (ctx: MonthCtx) => React.ReactNode;
}> = ({ title, subtitle, onBack, children }) => {
  const now = new Date();
  const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
  const thisMonth = key(now);
  const lastMonth = key(new Date(now.getFullYear(), now.getMonth() - 1, 1));
  const [month, setMonth] = useState(thisMonth);
  const [y, m] = month.split('-').map(Number);
  const periodStart = new Date(y, m - 1, 1);
  const periodEnd = new Date(y, m, 0, 23, 59, 59, 999);
  const previousStart = new Date(y, m - 2, 1);
  const previousEnd = new Date(y, m - 1, 0, 23, 59, 59, 999);
  return (
    <div className="space-y-6">
      <ReportPeriodHeader
        title={title}
        subtitle={subtitle}
        onBack={onBack}
        closedKeys={[month]}
        quick={[
          { label: 'This month', active: month === thisMonth, onClick: () => setMonth(thisMonth) },
          { label: 'Last month', active: month === lastMonth, onClick: () => setMonth(lastMonth) },
        ]}
      >
        <label htmlFor={`month-${title}`} className="sr-only">Month</label>
        <input
          id={`month-${title}`}
          type="month"
          value={month}
          onChange={e => e.target.value && setMonth(e.target.value)}
          className="px-3 py-2 border border-slate-300 rounded-lg"
        />
      </ReportPeriodHeader>
      {children({ periodStart, periodEnd, month, previousStart, previousEnd })}
    </div>
  );
};

/** Quarter picker shell for true quarterly reports */
const QuarterScopedReportShell: React.FC<{
  title: string;
  subtitle: string;
  onBack: () => void;
  children: (ctx: { periodStart: Date; periodEnd: Date; quarter: number; year: number }) => React.ReactNode;
}> = ({ title, subtitle, onBack, children }) => {
  const now = new Date();
  const thisQ = { year: now.getFullYear(), quarter: Math.floor(now.getMonth() / 3) + 1 };
  const lastQ = thisQ.quarter === 1 ? { year: thisQ.year - 1, quarter: 4 } : { year: thisQ.year, quarter: thisQ.quarter - 1 };
  const [year, setYear] = useState(thisQ.year);
  const [quarter, setQuarter] = useState(thisQ.quarter);
  const periodStart = new Date(year, (quarter - 1) * 3, 1);
  const periodEnd = new Date(year, quarter * 3, 0, 23, 59, 59, 999);
  return (
    <div className="space-y-6">
      <ReportPeriodHeader
        title={title}
        subtitle={subtitle}
        onBack={onBack}
        closedKeys={[0, 1, 2].map(i => `${year}-${String((quarter - 1) * 3 + i + 1).padStart(2, '0')}`)}
        quick={[
          { label: 'This quarter', active: year === thisQ.year && quarter === thisQ.quarter, onClick: () => { setYear(thisQ.year); setQuarter(thisQ.quarter); } },
          { label: 'Last quarter', active: year === lastQ.year && quarter === lastQ.quarter, onClick: () => { setYear(lastQ.year); setQuarter(lastQ.quarter); } },
        ]}
      >
        <label htmlFor={`quarter-${title}`} className="sr-only">Quarter</label>
        <select
          id={`quarter-${title}`}
          value={quarter}
          onChange={e => setQuarter(Number(e.target.value))}
          className="px-3 py-2 border border-slate-300 rounded-lg"
        >
          <option value={1}>Q1 (Jan–Mar)</option>
          <option value={2}>Q2 (Apr–Jun)</option>
          <option value={3}>Q3 (Jul–Sep)</option>
          <option value={4}>Q4 (Oct–Dec)</option>
        </select>
        <label htmlFor={`year-${title}`} className="sr-only">Year</label>
        <select
          id={`year-${title}`}
          value={year}
          onChange={e => setYear(Number(e.target.value))}
          className="px-3 py-2 border border-slate-300 rounded-lg"
        >
          {Array.from({ length: 8 }, (_, i) => now.getFullYear() - 5 + i).map(y => (
            <option key={y} value={y}>{y}</option>
          ))}
        </select>
      </ReportPeriodHeader>
      {children({ periodStart, periodEnd, quarter, year })}
    </div>
  );
};

export const TaxReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads, expenses, invoices, invoiceFeesByLoad, settlements, factoringCompanies, drivers, employees, trucks } = useTMS();
  const { companyProfile } = useCompany();
  return (
    <MonthScopedReportShell
      title="Tax Report"
      subtitle="Taxable revenue, deductible expenses, and estimated tax base"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const financials = calculatePeriodFinancials({
          invoiceFeesByLoad,
          loads,
          expenses,
          settlements,
          invoices,
          factoringCompanies,
          drivers,
          employees,
          periodStart,
          periodEnd,
          trucks,
          defaultFactoringFeePercent: companyProfile.factoringFeePercent,
      accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false,
        });
        const estimatedTaxBase = Math.max(0, financials.netProfit);
        return (
          <div className="bg-white rounded-lg border border-slate-200 p-6 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div>
                <p className="text-sm text-slate-500">Gross Revenue</p>
                <p className="text-xl font-bold">{fmtMoney(financials.revenue)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Operating Expenses</p>
                <p className="text-xl font-bold">{fmtMoney(financials.operatingExpenses)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">
                  Dispatcher Commission{financials.dispatcherCostEstimated ? ' (Est.)' : ''}
                </p>
                <p className="text-xl font-bold">{fmtMoney(financials.dispatcherCost)}</p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Driver Pay + Factoring</p>
                <p className="text-xl font-bold">
                  {fmtMoney(financials.driverPay + financials.factoringFees)}
                </p>
              </div>
              <div>
                <p className="text-sm text-slate-500">Estimated Taxable Base</p>
                <p className="text-xl font-bold text-blue-700">{fmtMoney(estimatedTaxBase)}</p>
              </div>
            </div>
            {financials.factoringBelowCoverageTarget && (
              <div className="rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-900">
                Factoring coverage {financials.factoringCoveragePercent.toFixed(2)}% of revenue
                (target {financials.factoringCoverageTargetPercent}%). Fees include accrued{' '}
                {fmtMoney(financials.factoringAccruedFees)} on unfactored revenue; actual{' '}
                {fmtMoney(financials.factoringActualFees)} uses historical invoice rates.
              </div>
            )}
            <p className="text-xs text-slate-500">
              Net profit for period: {fmtMoney(financials.netProfit)}. This is a management summary - not a filed tax return.
            </p>
            <IFTAReportPanel />
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const FuelVendorReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { expenses } = useTMS();
  return (
    <MonthScopedReportShell
      title="Fuel Vendor Report"
      subtitle="Fuel spend grouped by vendor"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const rows = expenses.filter(e => {
          if (e.status === 'rejected') return false;
          if ((e.type || '').toLowerCase() !== 'fuel' && (e.category || '').toLowerCase() !== 'fuel') {
            return false;
          }
          const d = tryParseDateOnlyLocal(e.date || e.createdAt || '');
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        const byVendor: Record<string, { amount: number; count: number }> = {};
        rows.forEach(e => {
          const vendor = (e.vendor || 'Unknown vendor').trim() || 'Unknown vendor';
          if (!byVendor[vendor]) byVendor[vendor] = { amount: 0, count: 0 };
          byVendor[vendor].amount += Number(e.amount) || 0;
          byVendor[vendor].count += 1;
        });
        const sorted = Object.entries(byVendor).sort((a, b) => b[1].amount - a[1].amount);
        const total = sorted.reduce((s, [, v]) => s + v.amount, 0);
        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b flex justify-between">
              <span className="font-medium text-slate-700">{sorted.length} vendors</span>
              <span className="font-bold">{fmtMoney(total)}</span>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Vendor</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Transactions</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={3} className="px-6 py-8 text-center text-slate-500">No fuel expenses this month</td></tr>
                ) : (
                  sorted.map(([vendor, data]) => (
                    <tr key={vendor}>
                      <td className="px-6 py-3 text-sm text-slate-900">{vendor}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">{data.count}</td>
                      <td className="px-6 py-3 text-sm text-right font-medium">{fmtMoney(data.amount)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const CustomerAnalyticsReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads } = useTMS();
  return (
    <MonthScopedReportShell
      title="Customer Report"
      subtitle="Booked revenue by customer/broker"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const periodLoads = loads.filter(l => {
          // Same loads and dates as the P&L (TONU counts; in transit by pickup date).
          if (!isFinancialRevenueLoad(l)) return false;
          const d = getLoadBusinessDate(l);
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        const byCustomer: Record<string, { revenue: number; loads: number; miles: number }> = {};
        periodLoads.forEach(l => {
          const key = (l.customerName || l.brokerName || 'Unknown').trim() || 'Unknown';
          if (!byCustomer[key]) byCustomer[key] = { revenue: 0, loads: 0, miles: 0 };
          byCustomer[key].revenue += getReportingRevenue(l); // broker-paid lumper is pass-through
          byCustomer[key].loads += 1;
          byCustomer[key].miles += getLoadMiles(l);
        });
        const sorted = Object.entries(byCustomer).sort((a, b) => b[1].revenue - a[1].revenue);
        const total = sorted.reduce((s, [, v]) => s + v.revenue, 0);
        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b flex justify-between">
              <span className="font-medium text-slate-700">{sorted.length} customers · {periodLoads.length} loads</span>
              <span className="font-bold">{fmtMoney(total)}</span>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Customer</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Miles</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Revenue</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">No delivered loads this month</td></tr>
                ) : (
                  sorted.map(([name, data]) => (
                    <tr key={name}>
                      <td className="px-6 py-3 text-sm text-slate-900">{name}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">{data.loads}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">{Math.round(data.miles).toLocaleString()}</td>
                      <td className="px-6 py-3 text-sm text-right font-medium">{fmtMoney(data.revenue)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const UnitRevenueReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads, trucks } = useTMS();
  return (
    <MonthScopedReportShell
      title="Unit Revenue"
      subtitle="Booked revenue by truck/unit"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const periodLoads = loads.filter(l => {
          // Same loads and dates as the P&L (TONU counts; in transit by pickup date).
          if (!isFinancialRevenueLoad(l)) return false;
          const d = getLoadBusinessDate(l);
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        const byUnit: Record<string, { label: string; revenue: number; loads: number; miles: number }> = {};
        periodLoads.forEach(l => {
          const { id, label } = truckUnitGroup(l.truckId, trucks, l.truckNumber);
          if (!byUnit[id]) byUnit[id] = { label, revenue: 0, loads: 0, miles: 0 };
          byUnit[id].revenue += getReportingRevenue(l); // broker-paid lumper is pass-through
          byUnit[id].loads += 1;
          byUnit[id].miles += getLoadMiles(l);
        });
        const sorted = Object.entries(byUnit).sort((a, b) => b[1].revenue - a[1].revenue);
        const total = sorted.reduce((s, [, v]) => s + v.revenue, 0);
        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b flex justify-between">
              <span className="font-medium text-slate-700">{sorted.length} units</span>
              <span className="font-bold">{fmtMoney(total)}</span>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Unit</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Miles</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Revenue</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">$/Mile</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">No unit revenue this month</td></tr>
                ) : (
                  sorted.map(([unitId, data]) => (
                    <tr key={unitId}>
                      <td className="px-6 py-3 text-sm text-slate-900">{data.label}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">{data.loads}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">{Math.round(data.miles).toLocaleString()}</td>
                      <td className="px-6 py-3 text-sm text-right font-medium">{fmtMoney(data.revenue)}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">
                        {data.miles > 0 ? fmtMoney(data.revenue / data.miles) : '-'}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

export const UnitOperatingIncomeReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads, trucks, expenses, drivers, employees, settlements, invoices, invoiceFeesByLoad, factoringCompanies } = useTMS();
  const { companyProfile } = useCompany();
  return (
    <MonthScopedReportShell
      title="Unit Operating Income"
      subtitle="Revenue minus truck, driver, dispatcher, and factoring costs by unit"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const built = buildUnitOperatingRows({
          invoiceFeesByLoad,
          loads, trucks: trucks || [], expenses, drivers, employees, settlements, invoices, factoringCompanies,
          periodStart, periodEnd, accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false, defaultFactoringFeePercent: companyProfile.factoringFeePercent,
        });
        const sorted = built.rows
          .map(r => [r.id, { label:r.label, revenue:r.revenue, expenses:r.expenses, ooInsuranceRecovered:r.ooInsuranceRecovered, driver:r.driver, dispatcher:r.dispatcher, factoring:r.factoring, loads:r.loads, miles:r.miles }] as const)
          .sort((a,b) => (b[1].revenue-b[1].expenses-b[1].driver-b[1].dispatcher-b[1].factoring) - (a[1].revenue-a[1].expenses-a[1].driver-a[1].dispatcher-a[1].factoring));
        // Trucks with a monthly payment but no start date: counted from the date the truck was added.
        const noStart = (trucks || []).filter(t => Number(t.monthlyPayment) > 0 && !t.leaseStartDate && !t.loanStartDate && !t.purchaseDate);
        const exportCsv = () => {
          // Real numbers, not text: a negative number stays a number a spreadsheet can add up.
          const c = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;
          const rows: Array<Array<string | number>> = [['Unit', 'Loads', 'Miles', 'Revenue', 'Op. Exp', 'O/O Insurance Recovered', 'Driver', 'Dispatcher', 'Factoring', 'Operating Income']];
          sorted.forEach(([, d]) => rows.push([d.label, d.loads, d.miles, c(d.revenue), c(d.expenses), c(d.ooInsuranceRecovered || 0), c(d.driver), c(d.dispatcher), c(d.factoring), c(d.revenue - d.expenses - d.driver - d.dispatcher - d.factoring)]));
          const a = document.createElement('a');
          a.href = URL.createObjectURL(new Blob([rowsToCsv(rows)], { type: 'text/csv;charset=utf-8;' }));
          a.download = `unit-operating-${periodStart.getFullYear()}-${String(periodStart.getMonth() + 1).padStart(2, "0")}.csv`;
          a.click();
        };
        return (
          <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {noStart.length > 0 ? (
              <p role="note" className="text-xs text-amber-700">No payment start date: {noStart.map(t => t.number || t.truckNumber || t.id).join(', ')}. These are counted from the date the truck was added.</p>
            ) : <span />}
            <button type="button" onClick={exportCsv} className="px-3 py-1.5 border rounded-lg text-sm">Export CSV</button>
          </div>
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Unit</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Revenue</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Op. Exp</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">O/O Insurance Recovered</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Driver</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Dispatcher</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Factoring</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Op. Income</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={9} className="px-6 py-8 text-center text-slate-500">No unit activity this month</td></tr>
                ) : (
                  sorted.map(([unitId, data]) => {
                    const income =
                      data.revenue - data.expenses - data.driver - data.dispatcher - data.factoring;
                    return (
                      <tr key={unitId}>
                        <td className="px-6 py-3 text-sm text-slate-900">{data.label}</td>
                        <td className="px-6 py-3 text-sm text-right text-slate-600">{data.loads}</td>
                        <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.revenue)}</td>
                        <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.expenses)}</td>
                        <td className="px-6 py-3 text-sm text-right text-emerald-700">{fmtMoney(data.ooInsuranceRecovered || 0)}</td>
                        <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.driver)}</td>
                        <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.dispatcher)}</td>
                        <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.factoring)}</td>
                        <td className={`px-6 py-3 text-sm text-right font-medium ${income >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                          {fmtMoney(income)}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const StateMilesTable: React.FC<{ periodStart: Date; periodEnd: Date }> = ({ periodStart, periodEnd }) => {
  const { loads, trips } = useTMS();
  const periodLoads = loads.filter(l => {
    if (!isMilesLoadStatus(l.status)) return false;
    const d = getLoadMilesDate(l);
    if (!d) return false;
    return d >= periodStart && d <= periodEnd;
  });
  const withStored = periodLoads.filter(l => (l.stateMiles?.length || 0) > 0).length;
  const byState = sumStateMiles(
    periodLoads.map(l => ({
      stateMiles: l.stateMiles,
      originState: l.originState,
      destState: l.destState,
      miles: getLoadMiles(l),
    }))
  );
  (trips || []).filter(t => t.isEmptyMove).forEach(t => {
    const d = tryParseDateOnlyLocal(t.pickupDate || '');
    if (!d || d < periodStart || d > periodEnd) return;
    emptyMoveStateMiles([t]).forEach(row => {
      if (!byState[row.state]) byState[row.state] = { miles: 0, loads: 0 };
      byState[row.state].miles += row.miles;
    });
  });
  const sorted = Object.entries(byState).sort((a, b) => b[1].miles - a[1].miles);
  const total = sorted.reduce((s, [, v]) => s + v.miles, 0);
  // Whole miles per state that add up to the total shown.
  const shownMiles = roundMilesToTotal(sorted.map(([, v]) => v.miles));
  return (
    <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
      <div className="px-6 py-3 border-b text-xs text-slate-500">
        {withStored} of {periodLoads.length} loads have stored stateMiles.
        Others use 50/50 origin/destination allocation.
        Total: {Math.round(total).toLocaleString()} mi
      </div>
      <table className="min-w-full divide-y divide-slate-200">
        <thead className="bg-slate-50">
          <tr>
            <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">State</th>
            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Load touches</th>
            <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Allocated Miles</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {sorted.length === 0 ? (
            <tr><td colSpan={3} className="px-6 py-8 text-center text-slate-500">No state miles this period</td></tr>
          ) : (
            sorted.map(([state, data], rowIndex) => (
              <tr key={state}>
                <td className="px-6 py-3 text-sm font-medium text-slate-900">{state}</td>
                <td className="px-6 py-3 text-sm text-right text-slate-600">{data.loads}</td>
                <td className="px-6 py-3 text-sm text-right font-medium">{shownMiles[rowIndex].toLocaleString()}</td>
              </tr>
            ))
          )}
        </tbody>
      </table>
    </div>
  );
};

export const StateMilesReport: React.FC<{
  onBack: () => void;
  title?: string;
  subtitle?: string;
  scope?: 'month' | 'quarter';
  includeIFTA?: boolean;
}> = ({
  onBack,
  title = 'IRP / IFTA State Miles',
  subtitle = 'Uses load.stateMiles when present; otherwise allocates total miles by origin/destination state',
  scope = 'month',
  includeIFTA = false,
}) => {
  if (scope === 'quarter') {
    return (
      <QuarterScopedReportShell title={title} subtitle={subtitle} onBack={onBack}>
        {({ periodStart, periodEnd, quarter, year }) => (
          <div>
            <StateMilesTable periodStart={periodStart} periodEnd={periodEnd} />
            {includeIFTA && <IFTAReportPanel quarter={`Q${quarter}` as 'Q1'|'Q2'|'Q3'|'Q4'} year={year} />}
          </div>
        )}
      </QuarterScopedReportShell>
    );
  }
  return (
    <MonthScopedReportShell title={title} subtitle={subtitle} onBack={onBack}>
      {({ periodStart, periodEnd }) => (
        <StateMilesTable periodStart={periodStart} periodEnd={periodEnd} />
      )}
    </MonthScopedReportShell>
  );
};

const UnitMilesReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads, trucks } = useTMS();
  return (
    <MonthScopedReportShell
      title="Unit Miles"
      subtitle="Loaded miles by truck/unit"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const periodLoads = loads.filter(l => {
          if (!isMilesLoadStatus(l.status)) return false;
          // Same date rule as IRP state miles (in transit files by pickup date).
          const d = getLoadMilesDate(l);
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        const byUnit: Record<string, { label: string; miles: number; loads: number }> = {};
        periodLoads.forEach(l => {
          const { id, label } = truckUnitGroup(l.truckId, trucks, l.truckNumber);
          if (!byUnit[id]) byUnit[id] = { label, miles: 0, loads: 0 };
          byUnit[id].miles += getLoadMiles(l);
          byUnit[id].loads += 1;
        });
        const sorted = Object.entries(byUnit).sort((a, b) => b[1].miles - a[1].miles);
        const totalMiles = sorted.reduce((s, [, v]) => s + v.miles, 0);
        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b flex justify-between">
              <span className="font-medium text-slate-700">{sorted.length} units</span>
              <span className="font-bold">{Math.round(totalMiles).toLocaleString()} mi</span>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Unit</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Miles</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={3} className="px-6 py-8 text-center text-slate-500">No unit miles this month</td></tr>
                ) : (
                  sorted.map(([unitId, data]) => (
                    <tr key={unitId}>
                      <td className="px-6 py-3 text-sm text-slate-900">{data.label}</td>
                      <td className="px-6 py-3 text-sm text-right text-slate-600">{data.loads}</td>
                      <td className="px-6 py-3 text-sm text-right font-medium">{Math.round(data.miles).toLocaleString()}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const MilesPerGallonReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads, trucks, expenses } = useTMS();
  return (
    <MonthScopedReportShell
      title="Miles per Gallon"
      subtitle="MPG from loaded miles and recorded fuel gallons (estimated when gallons not recorded)"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const periodLoads = loads.filter(l => {
          if (!isMilesLoadStatus(l.status)) return false;
          // Same date rule as IRP state miles (in transit files by pickup date).
          const d = getLoadMilesDate(l);
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        const fuelExpenses = expenses.filter(e => {
          if (!passesFuelApproval(e)) return false;
          const type = (e.type || '').toLowerCase();
          const desc = (e.description || '').toLowerCase();
          if (type !== 'fuel' && !desc.includes('fuel')) return false;
          const d = tryParseDateOnlyLocal(String(e.date || e.createdAt || ''));
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        // Use recorded gallons when available; fall back to $/gal estimate
        const EST_PRICE_PER_GAL = 3.5;
        const byUnit: Record<string, { label: string; miles: number; fuelSpend: number; gallons: number; estimatedGallons: number }> = {};
        const ensure = (id: string, label: string) => {
          if (!byUnit[id]) byUnit[id] = { label, miles: 0, fuelSpend: 0, gallons: 0, estimatedGallons: 0 };
          return byUnit[id];
        };
        periodLoads.forEach(l => {
          const { id, label } = truckUnitGroup(l.truckId, trucks, l.truckNumber);
          ensure(id, label).miles += getLoadMiles(l);
        });
        fuelExpenses.forEach(e => {
          const { id, label } = truckUnitGroup(e.truckId, trucks, e.truckNumber);
          const row = ensure(id, label);
          const amount = typeof e.amount === 'number' ? e.amount : parseFloat(String(e.amount ?? ''));
          if (Number.isFinite(amount)) row.fuelSpend += amount;
          const recorded = getFuelGallonsFromExpense(e);
          if (recorded != null) {
            row.gallons += recorded;
          } else if (Number.isFinite(amount) && amount > 0) {
            row.estimatedGallons += amount / EST_PRICE_PER_GAL;
          }
        });
        const sorted = Object.entries(byUnit)
          .filter(([, v]) => v.miles > 0 || v.fuelSpend > 0)
          .sort((a, b) => b[1].miles - a[1].miles);
        const hasEstimated = sorted.some(([, v]) => v.estimatedGallons > 0);
        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            {hasEstimated && (
            <p className="px-6 py-3 text-xs text-slate-500 border-b">
              Gallons estimated at ${EST_PRICE_PER_GAL.toFixed(2)}/gal only when quantity is not recorded on the expense.
            </p>
            )}
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Unit</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Miles</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Fuel $</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Gallons</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">MPG</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">No miles/fuel this month</td></tr>
                ) : (
                  sorted.map(([unitId, data]) => {
                    const totalGallons = data.gallons + data.estimatedGallons;
                    const mpg = totalGallons > 0 ? data.miles / totalGallons : 0;
                    const gallonsDisplay = data.gallons > 0
                      ? data.estimatedGallons > 0
                        ? `${data.gallons.toFixed(1)} + ~${data.estimatedGallons.toFixed(1)} est.`
                        : data.gallons.toFixed(1)
                      : data.estimatedGallons > 0
                        ? `~${data.estimatedGallons.toFixed(1)} est.`
                        : '-';
                    return (
                      <tr key={unitId}>
                        <td className="px-6 py-3 text-sm text-slate-900">{data.label}</td>
                        <td className="px-6 py-3 text-sm text-right">{Math.round(data.miles).toLocaleString()}</td>
                        <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.fuelSpend)}</td>
                        <td className="px-6 py-3 text-sm text-right text-slate-600">{gallonsDisplay}</td>
                        <td className="px-6 py-3 text-sm text-right font-medium">{mpg > 0 ? mpg.toFixed(1) : '-'}</td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const SettlementPayeeReport: React.FC<{
  onBack: () => void;
  title: string;
  subtitle: string;
  payeeColumn: string;
  emptyLabel: string;
  filterSettlements: (s: import('../types').Settlement, drivers: import('../types').Driver[]) => boolean;
  payeeId: (s: import('../types').Settlement) => string;
  payeeLabel: (s: import('../types').Settlement) => string;
}> = ({ onBack, title, subtitle, payeeColumn, emptyLabel, filterSettlements, payeeId, payeeLabel }) => {
  const { settlements, drivers, loads } = useTMS();
  return (
    <MonthScopedReportShell title={title} subtitle={subtitle} onBack={onBack}>
      {({ periodStart, periodEnd, previousStart, previousEnd }) => {
        // Allocate by load delivery dates — never count full multi-month net in every month
        const summarize = (start: Date, end: Date) => {
          const rows = settlements
            .filter(s => filterSettlements(s, drivers))
            .map(s => ({ s, alloc: allocateSettlementToPeriod(s, loads, start, end) }))
            .filter(row => row.alloc.inPeriod);
          const totals = rows.reduce((t, { s, alloc }) => ({
            gross: t.gross + alloc.grossShare,
            net: t.net + alloc.netShare,
            paid: t.paid + (s.status === 'paid' ? alloc.netShare : 0),
          }), { gross: 0, net: 0, paid: 0 });
          return { rows, ...totals, unpaid: totals.net - totals.paid };
        };
        const current = summarize(periodStart, periodEnd);
        const prior = summarize(previousStart, previousEnd);
        const allocated = current.rows;
        const byPayee: Record<string, { label: string; count: number; gross: number; net: number; paid: number }> = {};
        allocated.forEach(({ s, alloc }) => {
          const id = payeeId(s);
          if (!byPayee[id]) byPayee[id] = { label: payeeLabel(s), count: 0, gross: 0, net: 0, paid: 0 };
          byPayee[id].count += 1;
          byPayee[id].gross += alloc.grossShare;
          byPayee[id].net += alloc.netShare;
          if (s.status === 'paid') byPayee[id].paid += alloc.netShare;
        });
        const sorted = Object.entries(byPayee).sort((a, b) => b[1].gross - a[1].gross);
        const change = (now: number, before: number) => {
          const c = percentChange(now, before);
          return c == null ? 'No earlier data' : `${c >= 0 ? '+' : ''}${c}% vs last month`;
        };
        const tiles = [
          { label: 'Gross pay', value: current.gross, before: prior.gross },
          { label: 'Net pay', value: current.net, before: prior.net },
          { label: 'Paid', value: current.paid, before: prior.paid },
          { label: 'Still to pay', value: current.unpaid, before: prior.unpaid },
        ];
        return (
          <div className="space-y-4">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4" aria-label="Settlement totals">
            {tiles.map(t => (
              <div key={t.label} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{t.label}</p>
                <p className="mt-1 text-2xl font-bold text-slate-900">{fmtMoney(t.value)}</p>
                <p className="mt-1 text-xs text-slate-500">{change(t.value, t.before)}</p>
              </div>
            ))}
          </div>
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <div className="px-6 py-4 border-b">
              <span className="font-medium text-slate-700">{allocated.length} settlements (load-date allocated)</span>
            </div>
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">{payeeColumn}</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Count</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Gross</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Net</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Paid</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-slate-500">{emptyLabel}</td></tr>
                ) : (
                  sorted.map(([id, data]) => (
                    <tr key={id}>
                      <td className="px-6 py-3 text-sm text-slate-900">{data.label}</td>
                      <td className="px-6 py-3 text-sm text-right">{data.count}</td>
                      <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.gross)}</td>
                      <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.net)}</td>
                      <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.paid)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

const DispatcherSettlementsReport: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <SettlementPayeeReport
    onBack={onBack}
    title="Dispatcher Settlements"
    subtitle="Dispatcher settlement totals by payee"
    payeeColumn="Dispatcher"
    emptyLabel="No dispatcher settlements this month"
    filterSettlements={s => s.type === 'dispatcher'}
    payeeId={s => s.dispatcherId || s.driverId || s.id}
    payeeLabel={s => s.driverName || s.payeeName || s.dispatcherId || 'Unknown'}
  />
);

const UserSettlementsReport: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <SettlementPayeeReport
    onBack={onBack}
    title="User Settlements"
    subtitle="All settlement totals by payee"
    payeeColumn="Payee"
    emptyLabel="No settlements this month"
    filterSettlements={() => true}
    payeeId={s => s.driverId || s.dispatcherId || s.id}
    payeeLabel={s => s.driverName || s.payeeName || s.dispatcherId || s.driverId || 'Unknown'}
  />
);

const CarrierSettlementsReport: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <SettlementPayeeReport
    onBack={onBack}
    title="Carrier Settlements"
    subtitle="Owner-operator settlement totals"
    payeeColumn="Carrier / O-O"
    emptyLabel="No owner-operator settlements this month"
    filterSettlements={(s, drivers) => {
      if (s.type !== 'driver') return false;
      const driver = drivers.find(d => d.id === s.driverId);
      return driver?.type === 'OwnerOperator';
    }}
    payeeId={s => s.driverId || s.id}
    payeeLabel={s => s.driverName || s.payeeName || s.driverId || 'Unknown'}
  />
);

const CarrierPayReport: React.FC<{ onBack: () => void }> = ({ onBack }) => (
  <SettlementPayeeReport
    onBack={onBack}
    title="Carrier Pay"
    subtitle="Owner-operator paid and unpaid settlement summary"
    payeeColumn="Carrier / O-O"
    emptyLabel="No owner-operator pay this month"
    filterSettlements={(s, drivers) => {
      if (s.type !== 'driver') return false;
      const driver = drivers.find(d => d.id === s.driverId);
      return driver?.type === 'OwnerOperator';
    }}
    payeeId={s => s.driverId || s.id}
    payeeLabel={s => s.driverName || s.payeeName || s.driverId || 'Unknown'}
  />
);

const DispatcherManagementReport: React.FC<{ onBack: () => void }> = ({ onBack }) => {
  const { loads, employees, settlements } = useTMS();
  return (
    <MonthScopedReportShell
      title="Dispatcher Management Report"
      subtitle="Load volume and booked revenue by dispatcher"
      onBack={onBack}
    >
      {({ periodStart, periodEnd }) => {
        const periodLoads = loads.filter(l => {
          // Same loads and dates as the P&L (TONU counts; in transit by pickup date).
          if (!isFinancialRevenueLoad(l)) return false;
          const d = getLoadBusinessDate(l);
          if (!d) return false;
          return d >= periodStart && d <= periodEnd;
        });
        const accrued = calculateAccruedDispatcherCommission(periodLoads, settlements, employees);
        const byDisp: Record<string, { label: string; loads: number; revenue: number; commission: number }> = {};
        periodLoads.forEach(l => {
          const id = l.dispatcherId || 'unassigned';
          const emp = employees.find(e => e.id === l.dispatcherId);
          const label =
            (emp ? `${emp.firstName} ${emp.lastName}` : '') ||
            l.dispatcherName ||
            l.dispatcherId ||
            'Unassigned';
          if (!byDisp[id]) byDisp[id] = { label, loads: 0, revenue: 0, commission: 0 };
          byDisp[id].loads += 1;
          byDisp[id].revenue += getReportingRevenue(l);
          byDisp[id].commission += accrued.byLoadId[l.id] || 0;
        });
        const sorted = Object.entries(byDisp).sort((a, b) => b[1].revenue - a[1].revenue);
        return (
          <div className="bg-white rounded-lg border border-slate-200 overflow-hidden">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase">Dispatcher</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Loads</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Revenue</th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-slate-500 uppercase">Commission</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {sorted.length === 0 ? (
                  <tr><td colSpan={4} className="px-6 py-8 text-center text-slate-500">No dispatcher activity this month</td></tr>
                ) : (
                  sorted.map(([dispId, data]) => (
                    <tr key={dispId}>
                      <td className="px-6 py-3 text-sm text-slate-900">{data.label}</td>
                      <td className="px-6 py-3 text-sm text-right">{data.loads}</td>
                      <td className="px-6 py-3 text-sm text-right">{fmtMoney(data.revenue)}</td>
                      <td className="px-6 py-3 text-sm text-right font-medium">{fmtMoney(data.commission)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        );
      }}
    </MonthScopedReportShell>
  );
};

/** Month- or quarter-selectable operating expense report with category drill-down */
const PeriodExpensesReport: React.FC<{ filterType: string; title: string; scope?: 'month' | 'quarter' }> = ({
  filterType,
  title,
  scope = 'month',
}) => {
  const { expenses, trucks, drivers } = useTMS();
  const now = new Date();
  const [month, setMonth] = useState(`${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`);
  const [year, setYear] = useState(now.getFullYear());
  const [quarter, setQuarter] = useState(Math.floor(now.getMonth() / 3) + 1);
  const [truckFilter, setTruckFilter] = useState('');
  const [driverFilter, setDriverFilter] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);

  const periodStart = scope === 'quarter'
    ? new Date(year, (quarter - 1) * 3, 1)
    : (() => { const [y, m] = month.split('-').map(Number); return new Date(y, m - 1, 1); })();
  const periodEnd = scope === 'quarter'
    ? new Date(year, quarter * 3, 0, 23, 59, 59, 999)
    : (() => { const [y, m] = month.split('-').map(Number); return new Date(y, m, 0, 23, 59, 59, 999); })();

  const periodKey = scope === 'quarter' ? `${year}-Q${quarter}` : month;

  const monthExpenses = useMemo(() => {
    return expenses.filter(exp => {
      const d = tryParseDateOnlyLocal(exp.date || exp.createdAt || '');
      if (!d) return false;
      if (d < periodStart || d > periodEnd) return false;
      if (filterType === 'reefer_fuel') {
        const type = (exp.type || '').toLowerCase();
        const desc = (exp.description || '').toLowerCase();
        const cat = (exp.category || '').toLowerCase();
        const isReefer =
          type === 'reefer_fuel' ||
          type.includes('reefer') ||
          desc.includes('reefer') ||
          cat.includes('reefer');
        if (!isReefer) return false;
      } else if (filterType === 'maintenance') {
        const type = (exp.type || '').toLowerCase();
        const category = (exp.category || '').toLowerCase();
        const isMaint =
          type === 'maintenance' ||
          category === 'maintenance' ||
          type.includes('repair') ||
          category.includes('repair');
        if (!isMaint) return false;
      } else if (filterType !== 'all' && exp.type !== filterType) {
        return false;
      }
      if (truckFilter && exp.truckId !== truckFilter) return false;
      if (driverFilter && exp.driverId !== driverFilter) return false;
      return true;
    });
  }, [expenses, periodKey, filterType, truckFilter, driverFilter, periodStart, periodEnd]);

  const byCategory = useMemo(() => {
    const map: Record<string, number> = {};
    monthExpenses.forEach(e => {
      const cat = e.category || e.type || 'other';
      map[cat] = (map[cat] || 0) + (e.amount || 0);
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [monthExpenses]);

  const total = monthExpenses.reduce((s, e) => s + (e.amount || 0), 0);
  const drillRows = selectedCategory
    ? monthExpenses.filter(e => (e.category || e.type || 'other') === selectedCategory)
    : monthExpenses;

  const shiftMonth = (delta: number) => {
    const [y, m] = month.split('-').map(Number);
    const d = new Date(y, m - 1 + delta, 1);
    setMonth(`${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`);
    setSelectedCategory(null);
  };

  const fmt = (n: number) => `$${n.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900">{title}</h2>
          <p className="text-slate-500 text-sm">
            {scope === 'quarter' ? 'Quarterly operating expenses' : 'Month-by-month operating expenses'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {scope === 'quarter' ? (
            <>
              <select value={quarter} onChange={e => { setQuarter(Number(e.target.value)); setSelectedCategory(null); }} className="px-3 py-2 border rounded-lg">
                <option value={1}>Q1 (Jan–Mar)</option>
                <option value={2}>Q2 (Apr–Jun)</option>
                <option value={3}>Q3 (Jul–Sep)</option>
                <option value={4}>Q4 (Oct–Dec)</option>
              </select>
              <select value={year} onChange={e => { setYear(Number(e.target.value)); setSelectedCategory(null); }} className="px-3 py-2 border rounded-lg">
                {Array.from({ length: 8 }, (_, i) => now.getFullYear() - 5 + i).map(y => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </>
          ) : (
            <>
              <button type="button" onClick={() => shiftMonth(-1)} className="px-3 py-2 border rounded-lg">← Prev</button>
              <input type="month" value={month} onChange={e => { setMonth(e.target.value); setSelectedCategory(null); }} className="px-3 py-2 border rounded-lg" />
              <button type="button" onClick={() => shiftMonth(1)} className="px-3 py-2 border rounded-lg">Next →</button>
            </>
          )}
          <select value={truckFilter} onChange={e => setTruckFilter(e.target.value)} className="px-3 py-2 border rounded-lg">
            <option value="">All trucks</option>
            {trucks.map(t => <option key={t.id} value={t.id}>{t.number || t.truckNumber}</option>)}
          </select>
          <select value={driverFilter} onChange={e => setDriverFilter(e.target.value)} className="px-3 py-2 border rounded-lg">
            <option value="">All drivers</option>
            {drivers.map(d => <option key={d.id} value={d.id}>{d.firstName} {d.lastName}</option>)}
          </select>
        </div>
      </div>

      <div className="bg-white border rounded-lg p-6">
        <p className="text-sm text-slate-500 uppercase">{scope === 'quarter' ? 'Quarter total' : 'Month total'}</p>
        <p className="text-3xl font-bold text-slate-900">{fmt(total)}</p>
        <p className="text-sm text-slate-500 mt-1">{monthExpenses.length} expense(s)</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white border rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b font-semibold text-slate-800">By category (click to drill down)</div>
          <table className="w-full">
            <tbody>
              {byCategory.map(([cat, amt]) => (
                <tr
                  key={cat}
                  className={`border-b cursor-pointer hover:bg-slate-50 ${selectedCategory === cat ? 'bg-blue-50' : ''}`}
                  onClick={() => setSelectedCategory(cat === selectedCategory ? null : cat)}
                >
                  <td className="px-4 py-3 capitalize">{cat}</td>
                  <td className="px-4 py-3 text-right font-medium">{fmt(amt)}</td>
                </tr>
              ))}
              {byCategory.length === 0 && (
                <tr><td className="px-4 py-8 text-center text-slate-500" colSpan={2}>No expenses this period</td></tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="bg-white border rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b font-semibold text-slate-800">
            {selectedCategory ? `Details: ${selectedCategory}` : 'All records'}
          </div>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 sticky top-0">
                <tr>
                  <th className="px-3 py-2 text-left">Date</th>
                  <th className="px-3 py-2 text-left">Description</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {drillRows.map(e => (
                  <tr key={e.id} className="border-b">
                    <td className="px-3 py-2">{e.date?.split('T')[0]}</td>
                    <td className="px-3 py-2">{e.description}</td>
                    <td className="px-3 py-2 text-right">{fmt(e.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

const MonthlyExpensesReport: React.FC<{ filterType: string; title: string }> = (props) => (
  <PeriodExpensesReport {...props} scope="month" />
);

// Company Overview Report Component
export const CompanyOverviewReport: React.FC<{ onCancel: () => void }> = ({ onCancel }) => {
  const { loads, drivers, employees, settlements, expenses, factoringCompanies, invoices, invoiceFeesByLoad, trucks } = useTMS();
  const { companyProfile } = useCompany();
  const currentYear = new Date().getFullYear();

  const [startMonth, setStartMonth] = useState(1);
  const [startYear, setStartYear] = useState(currentYear - 1);
  const [endMonth, setEndMonth] = useState(1);
  const [endYear, setEndYear] = useState(currentYear);
  const [reportGenerated, setReportGenerated] = useState(false);

  // Generate years for dropdown (last 10 years to current year + 1)
  const years = Array.from({ length: 12 }, (_, i) => currentYear - 10 + i);
  const months = Array.from({ length: 12 }, (_, i) => i + 1);

  // Calculate report data
  const reportData = useMemo(() => {
    if (!reportGenerated) return null;

    const periodStart = new Date(startYear, startMonth - 1, 1);
    const periodEnd = new Date(endYear, endMonth, 0); // Last day of end month
    periodEnd.setHours(23, 59, 59, 999);

    // Filter loads by period
    const filteredLoads = loads.filter(load => {
      const date = getLoadBusinessDate(load);
      if (!date) return false;
      return date >= periodStart && date <= periodEnd;
    });

    // Delivered through paid all count as revenue loads
    const revenueLoads = filteredLoads.filter(l => isFinancialRevenueLoad(l));

    // Calculate revenue by driver type
    let companyDriverRevenue = 0;
    let ownerOperatorRevenue = 0;

    revenueLoads.forEach(load => {
      const grossAmount = getLoadRevenue(load);
      if (load.driverId) {
        const driver = drivers.find(d => d.id === load.driverId);
        if (driver) {
          const companyRevenue = calculateCompanyRevenue(grossAmount, driver);
          if (driver.type === 'OwnerOperator') {
            ownerOperatorRevenue += grossAmount;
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
    const totalMiles = revenueLoads.reduce((sum, l) => sum + getLoadMiles(l), 0);
    const loadsCompleted = revenueLoads.length;

    // Filter expenses by period
    const filteredExpenses = expenses.filter(expense => {
      const date = tryParseDateOnlyLocal(expense.date || expense.createdAt || '');
      if (!date) return false;
      return date >= periodStart && date <= periodEnd;
    });

    // Per-load accrual: settled line pay + estimates for unsettled loads
    const accrued = calculateAccruedDriverPay(revenueLoads, settlements, drivers);
    const totalDriverPay = accrued.total;
    const isEstimated = accrued.isEstimated;

    // Calculate company expenses (exclude rejected + O/O pass-through)
    const companyExpenses = filteredExpenses.filter(exp =>
      isCompanyRecognizedExpense(exp, drivers)
    );

    const totalExpenses = companyExpenses.reduce((sum, exp) => sum + (exp.amount || 0), 0);

    const accruedDispatcher = calculateAccruedDispatcherCommission(
      revenueLoads,
      settlements,
      employees
    );
    const dispatcherCost = accruedDispatcher.total;

    // Actual factoring fees + accrued estimate on unfactored revenue (BUG-019)
    const factoring = calculateFactoringAccrual(revenueLoads, invoices, factoringCompanies, { invoiceFeesByLoad, accrueUnfactored: companyProfile.factorAllLoads !== false });
    const factoringExpenses = factoring.total;

    const shared = calculatePeriodFinancials({
      invoiceFeesByLoad,
      loads, expenses, settlements, invoices, factoringCompanies, drivers, employees,
      periodStart, periodEnd, trucks: trucks || [],
      defaultFactoringFeePercent: companyProfile.factoringFeePercent,
      accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false,
    });
    const totalExpensesWithFees = shared.operatingExpenses + shared.factoringFees;
    const netProfit = shared.netProfit;
    const profitMargin = shared.profitMargin;
    const sharedRevenue = shared.revenue;

    // Get unique customers and brokers
    const uniqueCustomers = new Set(revenueLoads.map(l => l.customerName).filter(Boolean));
    const uniqueDrivers = new Set(revenueLoads.map(l => l.driverId).filter(Boolean));

    return {
      periodStart,
      periodEnd,
      totalRevenue: sharedRevenue,
      totalMiles,
      loadsCompleted,
      totalDriverPay: shared.driverPay,
      isEstimated,
      dispatcherCost: shared.dispatcherCost,
      dispatcherCostEstimated: accruedDispatcher.isEstimated,
      totalExpenses: totalExpensesWithFees,
      netProfit,
      profitMargin,
      factoring,
      uniqueCustomers: uniqueCustomers.size,
      activeDrivers: uniqueDrivers.size,
      // Same revenue as the total above and the P&L (broker-paid lumper is pass-through).
      avgRevenuePerLoad: loadsCompleted > 0 ? sharedRevenue / loadsCompleted : 0,
      avgMilesPerLoad: loadsCompleted > 0 ? totalMiles / loadsCompleted : 0,
      revenuePerMile: totalMiles > 0 ? sharedRevenue / totalMiles : 0,
    };
  }, [reportGenerated, startMonth, startYear, endMonth, endYear, loads, drivers, employees, settlements, expenses, factoringCompanies, invoices, invoiceFeesByLoad, companyProfile.factorAllLoads]);

  const formatCurrency = (amount: number): string => {
    return `$${amount.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  };

  const formatDate = (date: Date): string => {
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const handleGenerateReport = () => {
    setReportGenerated(true);
  };

  if (!reportGenerated) {
    return (
      <div className="bg-slate-900 rounded-lg shadow-lg border border-slate-700 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-700">
          <h2 className="text-lg font-semibold text-white">Report: Company Overview</h2>
        </div>
        <div className="p-6 space-y-6">
          {/* Start Date */}
          <div className="flex items-center gap-4">
            <label className="text-slate-300 w-24 text-right">Start Date <span className="text-red-400">*</span></label>
            <select
              value={startMonth}
              onChange={(e) => setStartMonth(Number(e.target.value))}
              className="bg-slate-800 border border-slate-600 text-white rounded-md px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {months.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              value={startYear}
              onChange={(e) => setStartYear(Number(e.target.value))}
              className="bg-slate-800 border border-slate-600 text-white rounded-md px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* End Date */}
          <div className="flex items-center gap-4">
            <label className="text-slate-300 w-24 text-right">End Date <span className="text-red-400">*</span></label>
            <select
              value={endMonth}
              onChange={(e) => setEndMonth(Number(e.target.value))}
              className="bg-slate-800 border border-slate-600 text-white rounded-md px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {months.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
            <select
              value={endYear}
              onChange={(e) => setEndYear(Number(e.target.value))}
              className="bg-slate-800 border border-slate-600 text-white rounded-md px-4 py-2 focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {years.map((y) => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          </div>

          {/* Buttons */}
          <div className="flex items-center gap-4 pt-4 border-t border-slate-700">
            <button
              onClick={handleGenerateReport}
              className="bg-blue-600 hover:bg-blue-700 text-white px-4 py-2 rounded-md font-medium flex items-center gap-2 transition-colors"
            >
              <FileSpreadsheet className="w-4 h-4" />
              Generate Report
            </button>
            <span className="text-slate-400">or</span>
            <button
              onClick={onCancel}
              className="text-red-400 hover:text-red-300 font-medium transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Report Generated - Show Results
  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white rounded-lg shadow-sm border border-slate-200 p-6">
        <div className="flex justify-between items-center">
          <div>
            <h2 className="text-2xl font-bold text-slate-900">Company Overview Report</h2>
            <p className="text-slate-600 mt-1">
              {formatDate(reportData!.periodStart)} - {formatDate(reportData!.periodEnd)}
            </p>
          </div>
          <button
            onClick={() => setReportGenerated(false)}
            className="text-blue-600 hover:text-blue-700 font-medium"
          >
            Change Date Range
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-lg flex items-center justify-center text-white">
              <DollarSign className="w-6 h-6" />
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-500">Total Revenue</p>
              <p className="text-2xl font-bold text-slate-900">{formatCurrency(reportData!.totalRevenue)}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-gradient-to-br from-blue-500 to-blue-600 rounded-lg flex items-center justify-center text-white">
              <MapPin className="w-6 h-6" />
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-500">Total Miles</p>
              <p className="text-2xl font-bold text-slate-900">{reportData!.totalMiles.toLocaleString()}</p>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <div className="w-12 h-12 bg-gradient-to-br from-purple-500 to-purple-600 rounded-lg flex items-center justify-center text-white">
              <Truck className="w-6 h-6" />
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-500">Loads Completed</p>
              <p className="text-2xl font-bold text-slate-900">{reportData!.loadsCompleted}</p>
            </div>
          </div>
        </div>

        <div className={`rounded-lg p-6 border shadow-sm ${
          reportData!.netProfit >= 0
            ? 'bg-gradient-to-br from-emerald-50 to-emerald-100 border-emerald-200'
            : 'bg-gradient-to-br from-red-50 to-red-100 border-red-200'
        }`}>
          <div className="flex items-center justify-between">
            <div className={`w-12 h-12 rounded-lg flex items-center justify-center text-white ${
              reportData!.netProfit >= 0
                ? 'bg-gradient-to-br from-emerald-500 to-emerald-600'
                : 'bg-gradient-to-br from-red-500 to-red-600'
            }`}>
              <TrendingUp className="w-6 h-6" />
            </div>
            <div className="text-right">
              <p className="text-sm font-medium text-slate-500">Net Profit</p>
              <p className={`text-2xl font-bold ${reportData!.netProfit >= 0 ? 'text-emerald-700' : 'text-red-700'}`}>
                {formatCurrency(reportData!.netProfit)}
              </p>
            </div>
          </div>
          <p className="text-sm text-slate-600 mt-2">{reportData!.profitMargin.toFixed(1)}% margin</p>
        </div>
      </div>

      {/* Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Financial Summary */}
        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Financial Summary</h3>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Total Revenue</span>
              <span className="font-semibold text-emerald-600">{formatCurrency(reportData!.totalRevenue)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Total Expenses</span>
              <span className="font-semibold text-red-600">{formatCurrency(reportData!.totalExpenses)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Driver Pay {reportData!.isEstimated && <span className="text-xs text-yellow-600">(Est.)</span>}</span>
              <span className="font-semibold text-blue-600">{formatCurrency(reportData!.totalDriverPay)}</span>
            </div>
            <div className="flex justify-between items-center py-2 border-b border-slate-100">
              <span className="text-slate-600">
                Dispatcher Commission
                {reportData!.dispatcherCostEstimated && <span className="text-xs text-yellow-600"> (Est.)</span>}
              </span>
              <span className="font-semibold text-blue-600">{formatCurrency(reportData!.dispatcherCost)}</span>
            </div>
            <div className="flex justify-between py-2 pt-4 border-t-2 border-slate-200">
              <span className="font-bold text-slate-900">Net Profit</span>
              <span className={`font-bold ${reportData!.netProfit >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
                {formatCurrency(reportData!.netProfit)}
              </span>
            </div>
          </div>
        </div>

        {/* Operations Summary */}
        <div className="bg-white rounded-lg p-6 border border-slate-200 shadow-sm">
          <h3 className="text-lg font-bold text-slate-900 mb-4">Operations Summary</h3>
          <div className="space-y-3">
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Active Customers</span>
              <span className="font-semibold text-slate-900">{reportData!.uniqueCustomers}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Active Drivers</span>
              <span className="font-semibold text-slate-900">{reportData!.activeDrivers}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Avg Revenue/Load</span>
              <span className="font-semibold text-slate-900">{formatCurrency(reportData!.avgRevenuePerLoad)}</span>
            </div>
            <div className="flex justify-between py-2 border-b border-slate-100">
              <span className="text-slate-600">Avg Miles/Load</span>
              <span className="font-semibold text-slate-900">{reportData!.avgMilesPerLoad.toFixed(0)}</span>
            </div>
            <div className="flex justify-between py-2">
              <span className="text-slate-600">Revenue/Mile</span>
              <span className="font-semibold text-slate-900">{formatCurrency(reportData!.revenuePerMile)}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

// Profit & Loss Report Component - TruckingOffice Style
export const ProfitLossReport: React.FC<{ onCancel: () => void }> = ({ onCancel }) => {
  const { loads, drivers, employees, settlements, expenses, factoringCompanies, invoices, invoiceFeesByLoad, trucks } = useTMS();
  const { companyProfile } = useCompany();

  const today = new Date();
  const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1);
  const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0);

  const toLocalDateInput = (d: Date) => {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
  };

  const [beginDate, setBeginDate] = useState(toLocalDateInput(firstDayOfMonth));
  const [endDate, setEndDate] = useState(toLocalDateInput(lastDayOfMonth));
  const [reportGenerated, setReportGenerated] = useState(false);
  const [dateError, setDateError] = useState<string | null>(null);

  // Calculate report data
  const reportData = useMemo(() => {
    if (!reportGenerated) return null;

    const periodStart = tryParseDateOnlyLocal(beginDate);
    const periodEnd = tryParseDateOnlyLocal(endDate);
    if (!periodStart || !periodEnd || periodStart > periodEnd) return null;
    periodEnd.setHours(23, 59, 59, 999);

    // Filter loads by period (delivered through paid)
    const filteredLoads = loads.filter(load => {
      const date = getLoadBusinessDate(load);
      return !!date && isFinancialRevenueLoad(load) && date >= periodStart && date <= periodEnd;
    });

    // Calculate Income
    let primaryFees = 0;
    let fuelSurcharge = 0;
    let accessoryFees = 0;
    const otherRevenue = 0;

    filteredLoads.forEach(load => {
      primaryFees += load.rate || 0;
      fuelSurcharge += getLoadFsc(load);
      accessoryFees += getLoadAccessorials(load);
    });

    const totalRevenue = primaryFees + fuelSurcharge + accessoryFees + otherRevenue;
    const totalIncome = totalRevenue;

    // Company-recognized expenses in period (excludes rejected + O/O pass-through)
    const filteredExpenses = expenses.filter(expense => {
      if (!isCompanyRecognizedExpense(expense, drivers)) return false;
      const date = tryParseDateOnlyLocal(expense.date || expense.createdAt || '');
      if (!date) return false;
      return date >= periodStart && date <= periodEnd;
    });

    // Per-load accrual: settled line pay + estimates for unsettled loads
    const accrued = calculateAccruedDriverPay(filteredLoads, settlements, drivers);
    const driverExpenses = accrued.total;
    const isEstimated = accrued.isEstimated;

    // Calculate other operating expenses by canonical category (no overlap)
    const expensesByCategory: Record<string, number> = {};
    filteredExpenses.forEach(expense => {
      const category = formatExpenseCategoryLabel(
        normalizeExpenseCategory(expense.type, expense.category)
      );
      expensesByCategory[category] = (expensesByCategory[category] || 0) + (expense.amount || 0);
    });
    // Whole cents: adding many amounts in binary leaves 249.99999999999994 instead of 250.
    Object.keys(expensesByCategory).forEach(k => { expensesByCategory[k] = Math.round(expensesByCategory[k] * 100) / 100; });

    const accruedDispatcher = calculateAccruedDispatcherCommission(
      filteredLoads,
      settlements,
      employees
    );
    const dispatcherCost = accruedDispatcher.total;

    const factoring = calculateFactoringAccrual(filteredLoads, invoices, factoringCompanies, { invoiceFeesByLoad, accrueUnfactored: companyProfile.factorAllLoads !== false });
    const factoringExpenses = factoring.total;

    const operatingExpenses = Object.values(expensesByCategory).reduce((sum, val) => sum + val, 0);
    const totalExpenses = driverExpenses + operatingExpenses + dispatcherCost + factoringExpenses;
    const shared = calculatePeriodFinancials({
      invoiceFeesByLoad,
      loads: filteredLoads, expenses, settlements, invoices, factoringCompanies,
      drivers, employees, trucks: trucks || [], periodStart, periodEnd,
      defaultFactoringFeePercent: companyProfile.factoringFeePercent,
      accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false,
    });
    const truckPayments = shared.truckPayments;
    const lumperCost = shared.lumperCost;
    const totalIncomeShared = shared.revenue;
    const totalExpensesShared = shared.operatingExpenses + shared.factoringFees + shared.dispatcherCost + shared.driverPay;
    const profitLoss = shared.netProfit;

    return {
      periodStart,
      periodEnd,
      income: {
        primaryFees,
        fuelSurcharge,
        accessoryFees,
        totalRevenue: totalIncomeShared,
        otherRevenue,
        totalIncome: totalIncomeShared,
        brokerLumper: shared.revenueLoads.reduce((sum, l) => sum + (l.lumperPaidBy === 'broker' ? (l.lumperAmount || l.lumperFee || 0) : 0), 0),
      },
      expenses: {
        drivers: shared.driverPay,
        isEstimated,
        byCategory: expensesByCategory,
        dispatcher: shared.dispatcherCost,
        dispatcherEstimated: accruedDispatcher.isEstimated,
        factoring: shared.factoringFees,
        factoringActual: factoring.actualFees,
        factoringAccrued: factoring.accruedFees,
        factoredRevenue: factoring.factoredRevenue,
        unfactoredRevenue: factoring.unfactoredRevenue,
        factoringCoveragePercent: factoring.coveragePercent,
        factoringBelowCoverageTarget: factoring.belowCoverageTarget,
        factoringDefaultPercent: factoring.defaultFeePercent,
        operating: shared.operatingExpenses - shared.truckPayments - shared.lumperCost,
        ooInsuranceRecovered: shared.ooInsuranceRecovered,
        truckPayments: shared.truckPayments,
        lumper: shared.lumperCost,
        total: totalExpensesShared,
      },
      profitLoss,
    };
  }, [reportGenerated, beginDate, endDate, loads, drivers, employees, settlements, expenses, factoringCompanies, invoices, invoiceFeesByLoad, companyProfile.factorAllLoads]);

  // A loss reads -$583.53 (sign before the dollar sign).
  const formatCurrency = (amount: number): string => {
    const text = `$${Math.abs(amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
    return amount < 0 ? `-${text}` : text;
  };

  const formatDateDisplay = (date: Date): string => {
    return date.toLocaleDateString('en-US', { month: '2-digit', day: '2-digit', year: 'numeric' });
  };

  const handleGenerateReport = () => {
    const start = tryParseDateOnlyLocal(beginDate);
    const end = tryParseDateOnlyLocal(endDate);
    if (!start || !end) {
      setDateError('Enter valid begin and end dates.');
      return;
    }
    if (start > end) {
      setDateError('Begin date must be on or before end date.');
      return;
    }
    setDateError(null);
    setReportGenerated(true);
  };

  const handleRunAgain = () => {
    setReportGenerated(false);
    setDateError(null);
  };

  const exportSpreadsheet = () => {
            if (!reportData) return;
            // Money stays numeric so a loss exports as -842.1, not guarded text.
            const rows: Array<Array<string | number>> = [
              ['Section', 'Line', 'Amount'],
              ['Income', 'Primary Fees', Number(reportData.income.primaryFees)],
              ['Income', 'Fuel Surcharge', Number(reportData.income.fuelSurcharge)],
              ['Income', 'Accessory Fees', Number(reportData.income.accessoryFees)],
              ['Income', 'Less broker-paid lumper (pass-through)', -(Number(reportData.income.brokerLumper || 0) || 0)],
              ['Income', 'Other Revenue', Number(reportData.income.otherRevenue)],
              ['Income', 'Total Income', Number(reportData.income.totalIncome)],
              [
                'Expense',
                reportData.expenses.isEstimated ? 'Drivers (Est.)' : 'Drivers',
                Number(reportData.expenses.drivers),
              ],
              [
                'Expense',
                reportData.expenses.dispatcherEstimated
                  ? 'Dispatcher Commission (Estimated)'
                  : 'Dispatcher Commission',
                Number(reportData.expenses.dispatcher),
              ],
              ['Expense', 'Factoring Fees (Actual + Accrued)', Number(reportData.expenses.factoring)],
              ['Expense', 'Factoring Fees Actual', Number(reportData.expenses.factoringActual || 0)],
              ['Expense', 'Factoring Fees Accrued', Number(reportData.expenses.factoringAccrued || 0)],
              ['Expense', 'Factored Revenue', Number(reportData.expenses.factoredRevenue || 0)],
              ['Expense', 'Unfactored Revenue', Number(reportData.expenses.unfactoredRevenue || 0)],
              ['Expense', 'Factoring Coverage %', Number(reportData.expenses.factoringCoveragePercent ?? 0)],
              ...Object.entries(reportData.expenses.byCategory).map(([cat, amt]) => [
                'Expense',
                cat,
                Number(amt),
              ]),
              ...(reportData.expenses.ooInsuranceRecovered > 0
                ? [['Expense', 'Less O/O insurance recovered in settlements', -Number(reportData.expenses.ooInsuranceRecovered)]]
                : []),
              ['Expense', 'Total Expenses', Number(reportData.expenses.total)],
              ['Truck Payments', '', Number(reportData.expenses.truckPayments ?? 0)],
      [LUMPER_LABEL, '', Number(reportData.expenses.lumper ?? 0)],
      ['Profit', 'Profit / (Loss)', Number(reportData.profitLoss)],
            ];
            const cents = (v: string | number) => (typeof v === 'number' && Number.isFinite(v) ? Math.round(v * 100) / 100 : v);
            const csv = rowsToCsv(rows.map(r => r.map(cents)));
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `pnl-${beginDate}-to-${endDate}.csv`;
            a.click();
            URL.revokeObjectURL(url);
          };

  // Same-length period just before, for the "vs previous period" figures.
  const previous = useMemo(() => {
    if (!reportGenerated) return null;
    const prev = previousPeriod(beginDate, endDate);
    if (!prev) return null;
    const ps = tryParseDateOnlyLocal(prev.begin);
    const pe = tryParseDateOnlyLocal(prev.end);
    if (!ps || !pe) return null;
    pe.setHours(23, 59, 59, 999);
    const prevLoads = loads.filter(load => {
      const date = getLoadBusinessDate(load);
      return !!date && isFinancialRevenueLoad(load) && date >= ps && date <= pe;
    });
    const f = calculatePeriodFinancials({
      invoiceFeesByLoad,
      loads: prevLoads, expenses, settlements, invoices, factoringCompanies,
      drivers, employees, trucks: trucks || [], periodStart: ps, periodEnd: pe,
      defaultFactoringFeePercent: companyProfile.factoringFeePercent,
      accrueUnfactoredFactoring: companyProfile.factorAllLoads !== false,
    });
    return { ...prev, revenue: f.revenue, costs: f.operatingExpenses + f.factoringFees + f.dispatcherCost + f.driverPay, profit: f.netProfit };
  }, [reportGenerated, beginDate, endDate, loads, drivers, employees, settlements, expenses, factoringCompanies, invoices, invoiceFeesByLoad, trucks, companyProfile.factoringFeePercent, companyProfile.factorAllLoads]);

  const presets = periodPresets();
  const activePreset = presets.find(pr => pr.begin === beginDate && pr.end === endDate)?.id;
  const days = periodDays(beginDate, endDate);

  if (!reportGenerated) {
    return (
      <div className="max-w-3xl mx-auto bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"><FileSpreadsheet className="w-5 h-5" /></div>
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Profit & Loss</h2>
            <p className="text-sm text-slate-500">Revenue, costs and profit for the period you pick, compared with the period before.</p>
          </div>
        </div>
        <form
          className="p-6 space-y-6"
          onSubmit={(e) => { e.preventDefault(); handleGenerateReport(); }}
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">Quick periods</p>
            <div className="flex flex-wrap gap-2" role="group" aria-label="Quick periods">
              {presets.map(pr => (
                <button
                  key={pr.id}
                  type="button"
                  aria-pressed={activePreset === pr.id}
                  onClick={() => { setBeginDate(pr.begin); setEndDate(pr.end); setDateError(null); }}
                  className={`px-3 py-1.5 rounded-full text-sm border transition-colors ${activePreset === pr.id ? 'bg-blue-600 border-blue-600 text-white' : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'}`}
                >
                  {pr.label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="pnl-begin" className="block text-sm font-medium text-slate-700 mb-1">Begin date <span className="text-red-500">*</span></label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input id="pnl-begin" type="date" value={beginDate} onChange={(e) => { setBeginDate(e.target.value); setDateError(null); }}
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
              </div>
            </div>
            <div>
              <label htmlFor="pnl-end" className="block text-sm font-medium text-slate-700 mb-1">End date <span className="text-red-500">*</span></label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 w-4 h-4" />
                <input id="pnl-end" type="date" value={endDate} onChange={(e) => { setEndDate(e.target.value); setDateError(null); }}
                  className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-2.5 text-slate-900 focus:ring-2 focus:ring-blue-500 focus:border-blue-500" />
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-600">
            {days > 0 ? <span>{formatPeriodLong(beginDate, endDate)} <span className="text-slate-400">({days} {days === 1 ? 'day' : 'days'})</span></span> : <span>Pick a begin and end date.</span>}
            <ClosedMonthBadge monthKeys={monthKeysBetween(beginDate, endDate)} />
          </div>
          {dateError && <p role="alert" className="text-sm text-red-600">{dateError}</p>}
          <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
            <button type="button" onClick={onCancel} className="px-4 py-2 rounded-lg text-slate-600 hover:bg-slate-100 font-medium">Cancel</button>
            <button type="submit" className="bg-blue-600 hover:bg-blue-700 text-white px-5 py-2.5 rounded-lg font-medium flex items-center gap-2 shadow-sm">
              <FileSpreadsheet className="w-4 h-4" />
              Generate Report
            </button>
          </div>
        </form>
      </div>
    );
  }

  const r = reportData!;
  const revenueBase = r.income.totalRevenue || 0;
  const pct = (amount: number) => (revenueBase > 0 ? `${((amount / revenueBase) * 100).toFixed(1)}%` : '');
  const margin = revenueBase > 0 ? (r.profitLoss / revenueBase) * 100 : null;
  const prevMargin = previous && previous.revenue > 0 ? (previous.profit / previous.revenue) * 100 : null;
  const costLines: Array<{ name: string; value: number }> = [
    { name: 'Drivers', value: r.expenses.drivers },
    { name: 'Dispatcher', value: r.expenses.dispatcher },
    { name: 'Factoring', value: r.expenses.factoring },
    { name: 'Truck payments', value: r.expenses.truckPayments || 0 },
    { name: 'Lumper', value: r.expenses.lumper || 0 },
    ...Object.entries(r.expenses.byCategory).map(([name, value]) => ({ name, value: Number(value) })),
  ].filter(c => c.value > 0).sort((a, b) => b.value - a.value);

  const Change: React.FC<{ current: number; prev: number | null | undefined; invert?: boolean; points?: boolean }> = ({ current, prev, invert, points }) => {
    if (prev == null) return <span className="text-xs text-slate-400">No earlier data</span>;
    const change = points ? Math.round((current - prev) * 10) / 10 : percentChange(current, prev);
    if (change == null) return <span className="text-xs text-slate-400">No earlier data</span>;
    const good = invert ? change <= 0 : change >= 0;
    return (
      <span className={`text-xs font-medium ${good ? 'text-green-700' : 'text-red-700'}`}>
        {change >= 0 ? '+' : ''}{change}{points ? ' pts' : '%'} vs previous period
      </span>
    );
  };
  const Tile: React.FC<{ label: string; value: string; tone?: string; children?: React.ReactNode }> = ({ label, value, tone, children }) => (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
      <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${tone || 'text-slate-900'}`}>{value}</p>
      <div className="mt-1">{children}</div>
    </div>
  );
  const Row: React.FC<{ label: React.ReactNode; amount: number; negative?: boolean; strong?: boolean; sub?: boolean }> = ({ label, amount, negative, strong, sub }) => (
    <tr className={`border-b border-slate-100 ${strong ? 'bg-slate-50' : ''}`}>
      <td className={`py-2 ${sub ? 'pl-8 text-sm text-slate-500' : 'pl-4'} pr-4 ${strong ? 'font-semibold text-slate-900' : 'text-slate-700'}`}>{label}</td>
      <td className={`py-2 px-4 text-right tabular-nums ${strong ? 'font-semibold text-slate-900' : sub ? 'text-sm text-slate-500' : 'text-slate-900'}`}>{negative ? '-' : ''}{formatCurrency(amount)}</td>
      <td className="py-2 px-4 text-right text-xs text-slate-400 tabular-nums w-20">{sub ? '' : pct(negative ? -amount : amount)}</td>
    </tr>
  );

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 print:hidden">
        <button onClick={handleRunAgain} className="px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
          <RefreshCw className="w-4 h-4" />
          Change period
        </button>
        <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 border border-slate-300 bg-white text-slate-700 hover:bg-slate-50">
          <Printer className="w-4 h-4" />
          Print
        </button>
        <button type="button" onClick={exportSpreadsheet} className="px-4 py-2 rounded-lg text-sm font-medium flex items-center gap-2 bg-blue-600 text-white hover:bg-blue-700 shadow-sm">
          <Download className="w-4 h-4" />
          Export Spreadsheet
        </button>
      </div>

      {/* Header */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-slate-100 flex items-center justify-center"><Building2 className="w-5 h-5 text-slate-500" /></div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">{companyProfile?.companyName || 'Your Company'}</h1>
            {companyProfile?.address1 && (
              <p className="text-sm text-slate-500">{[companyProfile.address1, companyProfile.address2].filter(Boolean).join(', ')}</p>
            )}
            {(companyProfile?.city || companyProfile?.state || companyProfile?.zip) && (
              <p className="text-sm text-slate-500">{[companyProfile.city, companyProfile.state, companyProfile.zip].filter(Boolean).join(', ')}</p>
            )}
            {companyProfile?.phone && (
              <p className="text-sm text-slate-500 flex items-center gap-1"><Phone className="w-3.5 h-3.5" />{companyProfile.phone}</p>
            )}
          </div>
        </div>
        <div className="text-right">
          <h2 className="text-lg font-semibold text-slate-900 flex items-center justify-end gap-2">Profit & Loss Statement <ClosedMonthBadge monthKeys={monthKeysBetween(beginDate, endDate)} /></h2>
          <p className="text-sm text-slate-500">Period: {formatDateDisplay(r.periodStart)} - {formatDateDisplay(r.periodEnd)}</p>
          {previous && <p className="text-xs text-slate-400">Compared with {formatPeriodLong(previous.begin, previous.end)}</p>}
        </div>
      </div>

      {/* Key figures */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Tile label="Total revenue" value={formatCurrency(r.income.totalRevenue)}><Change current={r.income.totalRevenue} prev={previous?.revenue} /></Tile>
        <Tile label="Total costs" value={formatCurrency(r.expenses.total)}><Change current={r.expenses.total} prev={previous?.costs} invert /></Tile>
        <Tile label="Net profit" value={formatCurrency(r.profitLoss)} tone={r.profitLoss >= 0 ? 'text-green-700' : 'text-red-700'}><Change current={r.profitLoss} prev={previous?.profit} /></Tile>
        <Tile label="Profit margin" value={margin == null ? '-' : `${margin.toFixed(1)}%`} tone={margin != null && margin < 0 ? 'text-red-700' : 'text-slate-900'}>
          {margin != null ? <Change current={Math.round(margin * 10) / 10} prev={prevMargin == null ? null : Math.round(prevMargin * 10) / 10} points /> : <span className="text-xs text-slate-400">No revenue</span>}
        </Tile>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Statement */}
        <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <table className="w-full">
            <thead>
              <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
                <th className="text-left py-2.5 px-4 font-semibold">Income</th>
                <th className="text-right py-2.5 px-4 font-semibold">Amount</th>
                <th className="text-right py-2.5 px-4 font-semibold">% of revenue</th>
              </tr>
            </thead>
            <tbody>
              <Row label="Primary Fees" amount={r.income.primaryFees} />
              <Row label="Fuel Surcharge" amount={r.income.fuelSurcharge} />
              <Row label="Accessory Fees" amount={r.income.accessoryFees} />
              {(r.income.brokerLumper || 0) > 0 && <Row label="Less broker-paid lumper (pass-through)" amount={r.income.brokerLumper} negative />}
              <Row label="Revenue" amount={r.income.totalRevenue} strong />
              <Row label="Other Revenue" amount={r.income.otherRevenue} />
              <Row label="Total Income" amount={r.income.totalIncome} strong />
            </tbody>
            <thead>
              <tr className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500 border-t border-slate-200">
                <th className="text-left py-2.5 px-4 font-semibold">Expenses</th>
                <th className="text-right py-2.5 px-4 font-semibold">Amount</th>
                <th className="text-right py-2.5 px-4 font-semibold">% of revenue</th>
              </tr>
            </thead>
            <tbody>
              <Row label={<>Drivers {r.expenses.isEstimated && <span className="text-amber-600 text-xs">(Est.)</span>}</>} amount={r.expenses.drivers} />
              <Row label={<>Dispatcher Commission{r.expenses.dispatcherEstimated && <span className="text-amber-600 text-xs"> (Estimated)</span>}</>} amount={r.expenses.dispatcher} />
              <Row label={`Factoring Fees${(r.expenses.factoringAccrued || 0) > 0 ? ' (actual + accrued)' : ''}`} amount={r.expenses.factoring} />
              {((r.expenses.factoringActual || 0) > 0 || (r.expenses.factoringAccrued || 0) > 0) && (
                <>
                  <Row label="Actual (factored)" amount={r.expenses.factoringActual || 0} sub />
                  <Row label={`Accrued (${(r.expenses.factoringDefaultPercent ?? 2.5).toFixed(1)}% unfactored)`} amount={r.expenses.factoringAccrued || 0} sub />
                </>
              )}
              <Row label="Truck Payments (lease/loan)" amount={r.expenses.truckPayments || 0} />
              {(() => {
                const missing = (trucks || []).filter(t => Number(t.monthlyPayment) > 0 && !t.leaseStartDate && !t.loanStartDate && !t.purchaseDate);
                if (!missing.length) return null;
                return <p className="text-xs text-amber-700 mt-1">No payment start date: {missing.map(t => t.number || t.truckNumber || t.id).join(', ')}. These are counted from the date the truck was added.</p>;
              })()}
              <Row label={LUMPER_LABEL} amount={r.expenses.lumper || 0} />
              {Object.entries(r.expenses.byCategory).map(([category, amount]) => (
                <Row key={category} label={category} amount={Number(amount)} />
              ))}
              {r.expenses.ooInsuranceRecovered > 0 && <Row label="Less O/O insurance recovered in settlements" amount={r.expenses.ooInsuranceRecovered} negative />}
              <Row label="Total Expenses" amount={r.expenses.total} strong />
            </tbody>
            <tbody>
              <tr className={r.profitLoss >= 0 ? 'bg-green-50' : 'bg-red-50'}>
                <td className="py-3 px-4 font-bold text-lg text-slate-900">Profit / (Loss)</td>
                <td className={`py-3 px-4 text-right font-bold text-lg tabular-nums ${r.profitLoss >= 0 ? 'text-green-700' : 'text-red-700'}`}>{formatCurrency(r.profitLoss)}</td>
                <td className="py-3 px-4 text-right text-xs text-slate-500 tabular-nums">{pct(r.profitLoss)}</td>
              </tr>
            </tbody>
          </table>
          {r.expenses.factoringBelowCoverageTarget && (
            <div className="m-4 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
              Factoring coverage {(r.expenses.factoringCoveragePercent ?? 0).toFixed(2)}% (target 100%). Accruing {(r.expenses.factoringDefaultPercent ?? 2.5).toFixed(1)}% on{' '}
              {formatCurrency(r.expenses.unfactoredRevenue || 0)} unfactored revenue. Actual {formatCurrency(r.expenses.factoringActual || 0)} + accrued{' '}
              {formatCurrency(r.expenses.factoringAccrued || 0)} = {formatCurrency(r.expenses.factoring)}.
            </div>
          )}
        </div>

        {/* Where the money went */}
        <div className="rounded-2xl border border-slate-200 bg-white shadow-sm p-5">
          <h3 className="text-sm font-semibold text-slate-900">Where the money went</h3>
          <p className="text-xs text-slate-500 mb-3">Costs as a share of revenue</p>
          {costLines.length === 0 ? (
            <p className="text-sm text-slate-500">No costs in this period.</p>
          ) : (
            <ResponsiveContainer width="100%" height={Math.max(160, costLines.length * 36 + 30)}>
              <BarChart data={costLines} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                <XAxis type="number" tickFormatter={(v) => `${(v / 1000).toFixed(0)}K`} stroke="#94a3b8" fontSize={11} />
                <YAxis type="category" dataKey="name" stroke="#64748b" fontSize={11} width={96} />
                <Tooltip formatter={(value: number) => `${formatCurrency(value)}${revenueBase > 0 ? ` (${((value / revenueBase) * 100).toFixed(1)}%)` : ''}`} />
                <Bar dataKey="value" radius={[0, 4, 4, 0]}>
                  {costLines.map((c, i) => <Cell key={c.name} fill={['#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'][Math.min(i, 4)]} />)}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
          <div className="mt-4 space-y-1.5 text-sm">
            <div className="flex justify-between"><span className="text-slate-500">Money in</span><span className="font-medium tabular-nums">{formatCurrency(revenueBase)}</span></div>
            <div className="flex justify-between"><span className="text-slate-500">Costs</span><span className="font-medium tabular-nums">-{formatCurrency(r.expenses.total)}</span></div>
            <div className="flex justify-between border-t border-slate-100 pt-1.5"><span className="font-semibold">Profit</span><span className={`font-semibold tabular-nums ${r.profitLoss >= 0 ? 'text-green-700' : 'text-red-700'}`}>{formatCurrency(r.profitLoss)}</span></div>
          </div>
        </div>
      </div>
    </div>
  );
};

type ReportCategory =
  | 'menu'
  | 'companyOverview'
  | 'tax'
  | 'profitLoss'
  | 'driverSettlements'
  | 'userSettlements'
  | 'carrierSettlements'
  | 'carrierPay'
  | 'dispatcherSettlements'
  | 'dispatcherManagement'
  | 'expenses'
  | 'fuelExpenses'
  | 'reeferFuelExpenses'
  | 'fuelVendor'
  | 'irpStateMiles'
  | 'quarterlyIFTA'
  | 'iftaAudit'
  | 'quarterlyMaintenance'
  | 'customerReport'
  | 'unitRevenue'
  | 'unitOperatingIncome'
  | 'milesPerGallon'
  | 'unitMiles'
  | 'legacyReports'
  | 'legacySettlements';

interface ReportItem {
  id: ReportCategory;
  label: string;
  description: string;
  icon: React.ReactNode;
  category: string;
}

const ReportsCombined: React.FC = () => {
  // The open report is kept in browser history: Back returns to the report list.
  const [currentReport, setCurrentReport] = useState<ReportCategory>(() => historyValue('report', 'menu') as ReportCategory);
  useHistoryNav<string>('report', currentReport, setCurrentReport as (r: string) => void, 'menu', { merge: true });
  // Find a report by name, and pin the ones you use most (kept in this browser).
  const [reportFilter, setReportFilter] = useState('');
  const [pinned, setPinned] = useState<string[]>(() => {
    try { return JSON.parse(window.localStorage.getItem('tms-pinned-reports') || '[]'); } catch { return []; }
  });
  const togglePin = (id: string) => setPinned(prev => {
    const next = prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id];
    try { window.localStorage.setItem('tms-pinned-reports', JSON.stringify(next)); } catch { /* storage blocked */ }
    return next;
  });

  const reportItems: ReportItem[] = [
    // Financial Reports
    {
      id: 'companyOverview',
      label: 'Company Overview',
      description: 'Overall company performance metrics',
      icon: <Building2 className="w-5 h-5" />,
      category: 'Financial Reports',
    },
    {
      id: 'tax',
      label: 'Tax Report',
      description: 'Tax-related financial summary',
      icon: <FileText className="w-5 h-5" />,
      category: 'Financial Reports',
    },
    {
      id: 'profitLoss',
      label: 'Profit & Loss',
      description: 'Revenue, expenses, and profit analysis',
      icon: <TrendingUp className="w-5 h-5" />,
      category: 'Financial Reports',
    },
    {
      id: 'legacyReports',
      label: 'Analytics Dashboard',
      description: 'Detailed analytics and charts',
      icon: <BarChart3 className="w-5 h-5" />,
      category: 'Financial Reports',
    },

    // Settlement Reports
    {
      id: 'driverSettlements',
      label: 'Driver Settlements',
      description: 'Driver pay and settlement records',
      icon: <Users className="w-5 h-5" />,
      category: 'Settlement Reports',
    },
    {
      id: 'legacySettlements',
      label: 'Settlement Management',
      description: 'Create and manage all settlements',
      icon: <Calculator className="w-5 h-5" />,
      category: 'Settlement Reports',
    },
    {
      id: 'userSettlements',
      label: 'User Settlements',
      description: 'User payment settlements',
      icon: <Users className="w-5 h-5" />,
      category: 'Settlement Reports',
    },
    {
      id: 'carrierSettlements',
      label: 'Carrier Settlements',
      description: 'Carrier payment records',
      icon: <Truck className="w-5 h-5" />,
      category: 'Settlement Reports',
    },
    {
      id: 'carrierPay',
      label: 'Carrier Pay',
      description: 'Carrier payment summary',
      icon: <DollarSign className="w-5 h-5" />,
      category: 'Settlement Reports',
    },
    {
      id: 'dispatcherSettlements',
      label: 'Dispatcher Settlements',
      description: 'Dispatcher commission settlements',
      icon: <Users className="w-5 h-5" />,
      category: 'Settlement Reports',
    },
    {
      id: 'dispatcherManagement',
      label: 'Dispatcher Management Report',
      description: 'Dispatcher performance metrics',
      icon: <ClipboardList className="w-5 h-5" />,
      category: 'Settlement Reports',
    },

    // Expense Reports
    {
      id: 'expenses',
      label: 'Expenses',
      description: 'General expense reports',
      icon: <DollarSign className="w-5 h-5" />,
      category: 'Expense Reports',
    },
    {
      id: 'fuelExpenses',
      label: 'Fuel Expenses',
      description: 'Fuel cost analysis',
      icon: <Fuel className="w-5 h-5" />,
      category: 'Expense Reports',
    },
    {
      id: 'reeferFuelExpenses',
      label: 'Reefer Fuel Expenses',
      description: 'Refrigeration fuel costs',
      icon: <Fuel className="w-5 h-5" />,
      category: 'Expense Reports',
    },
    {
      id: 'fuelVendor',
      label: 'Fuel Vendor',
      description: 'Fuel vendor spending breakdown',
      icon: <Building2 className="w-5 h-5" />,
      category: 'Expense Reports',
    },

    // Compliance/IFTA Reports
    {
      id: 'irpStateMiles',
      label: 'IRP - State Miles',
      description: 'Miles traveled by state',
      icon: <MapPin className="w-5 h-5" />,
      category: 'Compliance/IFTA Reports',
    },
    {
      id: 'quarterlyIFTA',
      label: 'Quarterly IFTA',
      description: 'Quarterly fuel tax report',
      icon: <FileText className="w-5 h-5" />,
      category: 'Compliance/IFTA Reports',
    },
    {
      id: 'iftaAudit',
      label: 'IFTA Audit',
      description: 'IFTA audit documentation',
      icon: <ClipboardList className="w-5 h-5" />,
      category: 'Compliance/IFTA Reports',
    },

    // Maintenance Reports
    {
      id: 'quarterlyMaintenance',
      label: 'Quarterly Maintenance',
      description: 'Fleet maintenance summary',
      icon: <Wrench className="w-5 h-5" />,
      category: 'Maintenance Reports',
    },

    // Performance Reports
    {
      id: 'customerReport',
      label: 'Customer Report',
      description: 'Customer activity and revenue',
      icon: <Building2 className="w-5 h-5" />,
      category: 'Performance Reports',
    },
    {
      id: 'unitRevenue',
      label: 'Unit Revenue',
      description: 'Revenue per unit analysis',
      icon: <DollarSign className="w-5 h-5" />,
      category: 'Performance Reports',
    },
    {
      id: 'unitOperatingIncome',
      label: 'Unit Operating Income',
      description: 'Operating income by unit',
      icon: <TrendingUp className="w-5 h-5" />,
      category: 'Performance Reports',
    },
    {
      id: 'milesPerGallon',
      label: 'Miles per Gallon',
      description: 'Fuel efficiency analysis',
      icon: <PieChart className="w-5 h-5" />,
      category: 'Performance Reports',
    },
    {
      id: 'unitMiles',
      label: 'Unit Miles',
      description: 'Miles traveled by unit',
      icon: <MapPin className="w-5 h-5" />,
      category: 'Performance Reports',
    },
  ];

  const filterText = reportFilter.trim().toLowerCase();
  const visibleItems = filterText
    ? reportItems.filter(i => `${i.label} ${i.description} ${i.category}`.toLowerCase().includes(filterText))
    : reportItems;
  const pinnedItems = pinned.map(id => reportItems.find(i => i.id === id)).filter((i): i is ReportItem => !!i);
  const renderReportCard = (item: ReportItem, where: string) => (
    <div key={`${where}-${item.id}`} className="relative bg-white">
      <button
        onClick={() => setCurrentReport(item.id)}
        className="w-full px-4 py-4 pr-12 flex items-center gap-4 hover:bg-slate-50 transition-colors text-left"
      >
        <div className="p-2 bg-blue-100 rounded-lg text-blue-600 flex-shrink-0">{item.icon}</div>
        <div className="min-w-0">
          <p className="font-medium text-slate-900 truncate">{item.label}</p>
          <p className="text-sm text-slate-500 truncate">{item.description}</p>
        </div>
      </button>
      <button
        type="button"
        onClick={() => togglePin(item.id)}
        aria-pressed={pinned.includes(item.id)}
        aria-label={`${pinned.includes(item.id) ? 'Unpin' : 'Pin'} ${item.label}`}
        title={pinned.includes(item.id) ? 'Unpin' : 'Pin to the top'}
        className={`absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-md hover:bg-slate-100 ${pinned.includes(item.id) ? 'text-amber-500' : 'text-slate-300'}`}
      >
        <Star className="w-4 h-4" fill={pinned.includes(item.id) ? 'currentColor' : 'none'} />
      </button>
    </div>
  );
  const categories = [
    'Financial Reports',
    'Settlement Reports',
    'Expense Reports',
    'Compliance/IFTA Reports',
    'Maintenance Reports',
    'Performance Reports',
  ];
  const filteredCategories = categories.filter(c => visibleItems.some(i => i.category === c));

  const renderReport = () => {
    switch (currentReport) {
      case 'legacyReports':
        return (
          <Suspense fallback={<PageLoader />}>
            <ReportsPage />
          </Suspense>
        );
      case 'legacySettlements':
      case 'driverSettlements':
        return (
          <Suspense fallback={<PageLoader />}>
            <SettlementsPage />
          </Suspense>
        );
      case 'companyOverview':
        return <CompanyOverviewReport onCancel={() => setCurrentReport('menu')} />;
      case 'tax':
        return <TaxReport onBack={() => setCurrentReport('menu')} />;
      case 'profitLoss':
        return <ProfitLossReport onCancel={() => setCurrentReport('menu')} />;
      case 'userSettlements':
        return <UserSettlementsReport onBack={() => setCurrentReport('menu')} />;
      case 'carrierSettlements':
        return <CarrierSettlementsReport onBack={() => setCurrentReport('menu')} />;
      case 'carrierPay':
        return <CarrierPayReport onBack={() => setCurrentReport('menu')} />;
      case 'dispatcherSettlements':
        return <DispatcherSettlementsReport onBack={() => setCurrentReport('menu')} />;
      case 'dispatcherManagement':
        return <DispatcherManagementReport onBack={() => setCurrentReport('menu')} />;
      case 'expenses':
        return <MonthlyExpensesReport filterType="all" title="Expenses Report" />;
      case 'fuelExpenses':
        return <MonthlyExpensesReport filterType="fuel" title="Fuel Expenses" />;
      case 'reeferFuelExpenses':
        return <MonthlyExpensesReport filterType="reefer_fuel" title="Reefer Fuel Expenses" />;
      case 'fuelVendor':
        return <FuelVendorReport onBack={() => setCurrentReport('menu')} />;
      case 'irpStateMiles':
        return <StateMilesReport onBack={() => setCurrentReport('menu')} title="IRP - State Miles" />;
      case 'quarterlyIFTA':
        return (
          <StateMilesReport
            onBack={() => setCurrentReport('menu')}
            title="Quarterly IFTA"
            subtitle="State-allocated miles for the selected calendar quarter"
            scope="quarter"
            includeIFTA
          />
        );
      case 'iftaAudit':
        return (
          <StateMilesReport
            onBack={() => setCurrentReport('menu')}
            title="IFTA Audit"
            subtitle="State mile allocation worksheet for audit support"
          />
        );
      case 'quarterlyMaintenance':
        return <PeriodExpensesReport filterType="maintenance" title="Quarterly Maintenance" scope="quarter" />;
      case 'customerReport':
        return <CustomerAnalyticsReport onBack={() => setCurrentReport('menu')} />;
      case 'unitRevenue':
        return <UnitRevenueReport onBack={() => setCurrentReport('menu')} />;
      case 'unitOperatingIncome':
        return <UnitOperatingIncomeReport onBack={() => setCurrentReport('menu')} />;
      case 'milesPerGallon':
        return <MilesPerGallonReport onBack={() => setCurrentReport('menu')} />;
      case 'unitMiles':
        return <UnitMilesReport onBack={() => setCurrentReport('menu')} />;
      default:
        return null;
    }
  };

  if (currentReport !== 'menu') {
    return (
      <div className="space-y-6">
        {/* Back bar: stays at the top while the report scrolls */}
        <div className="sticky top-0 z-30 -mx-4 px-4 py-2 bg-white/90 backdrop-blur border-b border-slate-200 flex items-center gap-3 print:hidden">
          <button
            type="button"
            onClick={() => setCurrentReport('menu')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-blue-500"
          >
            <ChevronRight className="w-4 h-4 rotate-180" />
            Back to Reports
          </button>
          <nav aria-label="Breadcrumb" className="text-sm text-slate-500 truncate">
            <span>Reports</span>
            <span className="mx-1.5">/</span>
            <span className="font-medium text-slate-900">{reportItems.find(r => r.id === currentReport)?.label || 'Report'}</span>
          </nav>
        </div>
        {renderReport()}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-3xl font-bold text-gray-900">Reports</h1>
        <p className="text-gray-600 mt-1">Access all reports and analytics in one place</p>
      </div>

      {/* Find and pin reports */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative flex-1 min-w-[240px] max-w-md">
          <label htmlFor="report-filter" className="sr-only">Find a report</label>
          <input
            id="report-filter"
            value={reportFilter}
            onChange={e => setReportFilter(e.target.value)}
            placeholder="Find a report (for example IFTA, driver, fuel)"
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm"
          />
        </div>
        <p className="text-xs text-slate-500">Click the star on a report to pin it at the top.</p>
      </div>

      {pinnedItems.length > 0 && !reportFilter && (
        <div className="bg-white rounded-lg shadow-sm border border-amber-200 overflow-hidden">
          <div className="px-4 py-3 bg-amber-50 border-b border-amber-200">
            <h2 className="text-sm font-semibold text-amber-800 uppercase tracking-wide">Pinned</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100">
            {pinnedItems.map(item => renderReportCard(item, 'pinned'))}
          </div>
        </div>
      )}

      {/* Report Categories */}
      <div className="space-y-6">
        {filteredCategories.length === 0 && <p className="text-sm text-slate-500">No report matches "{reportFilter}".</p>}
        {categories.map((category) => {
          const categoryItems = visibleItems.filter((item) => item.category === category);
          if (categoryItems.length === 0) return null;

          return (
            <div key={category} className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
              <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
                <h2 className="text-sm font-semibold text-slate-700 uppercase tracking-wide">{category}</h2>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-px bg-slate-100">
                {categoryItems.map((item) => renderReportCard(item, 'cat'))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default ReportsCombined;
