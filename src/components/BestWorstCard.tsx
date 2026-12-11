import React, { useMemo, useState } from 'react';
import { useTMS } from '../context/TMSContext';
import { calculateLoadProfit, estimateFleetMpg, rankProfitGroups, ProfitGroup } from '../services/loadProfit';
import { getLoadBusinessDate, isFinancialRevenueLoad } from '../services/businessLogic';
import type { Load } from '../types';

type GroupBy = 'lane' | 'broker' | 'driver';
const money = (n: number) => n.toLocaleString('en-US', { style: 'currency', currency: 'USD' });
const thisMonth = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`; };

/** Dashboard card: top 5 and bottom 5 lanes, brokers or drivers by profit per mile for a month. */
const BestWorstCard: React.FC<{ estimateFactoringPercent?: number }> = ({ estimateFactoringPercent = 0 }) => {
  const { loads, drivers, invoices, invoiceFeesByLoad, factoringCompanies, expenses } = useTMS();
  const [month, setMonth] = useState(thisMonth());
  const [groupBy, setGroupBy] = useState<GroupBy>('lane');

  const ranked = useMemo(() => {
    const driverById = new Map(drivers.map(d => [d.id, d]));
    const fuelExpenses = (expenses || []).filter(e => e.type === 'fuel');
    const fleetMpg = estimateFleetMpg(loads, fuelExpenses, l => driverById.get(l.driverId || '')?.type !== 'OwnerOperator');
    const inMonth = loads.filter(l => {
      if (!isFinancialRevenueLoad(l)) return false;
      const d = getLoadBusinessDate(l);
      return !!d && `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}` === month;
    });
    const keyOf = (l: Load) => groupBy === 'lane'
      ? `${(l.originState || '?').toUpperCase()} to ${(l.destState || '?').toUpperCase()}`
      : groupBy === 'broker'
        ? (l.brokerName || l.customerName || 'Unknown')
        : (l.driverName || (() => { const d = driverById.get(l.driverId || ''); return d ? `${d.firstName} ${d.lastName}` : 'Unassigned'; })());
    return rankProfitGroups(inMonth, l => calculateLoadProfit(l, { driver: driverById.get(l.driverId || ''), invoices, invoiceFeesByLoad, factoringCompanies, fuelExpenses, fleetMpg, estimateFactoringPercent }), keyOf);
  }, [loads, drivers, invoices, invoiceFeesByLoad, factoringCompanies, expenses, month, groupBy, estimateFactoringPercent]);

  const best = ranked.slice(0, 5);
  const worst = ranked.length > 5 ? ranked.slice(-Math.min(5, ranked.length - 5)).reverse() : [];

  const Rows: React.FC<{ title: string; rows: ProfitGroup[]; tone: string }> = ({ title, rows, tone }) => (
    <div>
      <h3 className={`text-sm font-semibold mb-2 ${tone}`}>{title}</h3>
      {rows.length === 0 ? <p className="text-sm text-slate-500">Not enough data.</p> : (
        <table className="w-full text-sm">
          <thead><tr className="text-xs text-slate-500"><th className="text-left font-medium">Name</th><th className="text-right font-medium">Loads</th><th className="text-right font-medium">Profit</th><th className="text-right font-medium">Per mile</th></tr></thead>
          <tbody>
            {rows.map(r => (
              <tr key={r.key} className="border-t border-slate-100">
                <td className="py-1.5 text-slate-800 truncate max-w-[12rem]">{r.key}</td>
                <td className="py-1.5 text-right text-slate-600">{r.loads}</td>
                <td className={`py-1.5 text-right ${r.profit >= 0 ? 'text-green-700' : 'text-red-700'}`}>{money(r.profit)}</td>
                <td className="py-1.5 text-right font-medium">{r.miles > 0 ? money(r.profitPerMile) : '-'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </div>
  );

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-6" aria-label="Best and worst by profit per mile">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <h2 className="text-lg font-bold text-slate-900">Best and worst (profit per mile)</h2>
        <div className="flex items-center gap-2">
          <div role="tablist" aria-label="Group by" className="inline-flex rounded-lg border border-slate-200 p-0.5">
            {(['lane', 'broker', 'driver'] as GroupBy[]).map(g => (
              <button key={g} type="button" role="tab" aria-selected={groupBy === g} onClick={() => setGroupBy(g)}
                className={`px-3 py-1 text-sm rounded-md ${groupBy === g ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-50'}`}>
                {g === 'lane' ? 'Lanes' : g === 'broker' ? 'Brokers' : 'Drivers'}
              </button>
            ))}
          </div>
          <label htmlFor="best-worst-month" className="sr-only">Month</label>
          <input id="best-worst-month" type="month" value={month} onChange={e => setMonth(e.target.value)} className="px-2 py-1 border border-slate-300 rounded-lg text-sm" />
        </div>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Rows title="Best 5" rows={best} tone="text-green-700" />
        <Rows title="Worst 5" rows={worst} tone="text-red-700" />
      </div>
      <p className="mt-3 text-xs text-slate-500">Profit = revenue minus driver pay, dispatcher commission, factoring fee, company lumper and a fuel estimate (company loads, when fuel data exists).</p>
    </div>
  );
};

export default BestWorstCard;
