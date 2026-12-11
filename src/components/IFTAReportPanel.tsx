import React, { useMemo, useState } from 'react';
import { useTMS } from '../context/TMSContext';
import { useCompany } from '../context/CompanyContext';
import { calculateIFTAReturn } from '../services/iftaService';
import { buildEmptyMoveIftaRows } from '../services/emptyMoveMiles';
import { getIFTARatesForQuarter } from '../services/iftaRates';
import { rowsToCsv } from '../services/dataSafety';
import { LoadStatus } from '../types';
import { getLoadMiles, isTonuLoad } from '../services/businessLogic';

const IFTAReportPanel: React.FC<{ quarter?: 'Q1'|'Q2'|'Q3'|'Q4'; year?: number }> = ({ quarter: controlledQuarter, year: controlledYear }) => {
  const { loads, expenses, drivers, trucks, trips } = useTMS();
  const { companyProfile } = useCompany();
  const now = new Date();
  const [quarter, setQuarter] = useState<'Q1'|'Q2'|'Q3'|'Q4'>(controlledQuarter || (`Q${Math.floor(now.getMonth()/3)+1}` as never));
  const [year, setYear] = useState(controlledYear || now.getFullYear());
  React.useEffect(() => { if (controlledQuarter) setQuarter(controlledQuarter); }, [controlledQuarter]);
  React.useEffect(() => { if (controlledYear) setYear(controlledYear); }, [controlledYear]);
  const report = useMemo(() => {
    const stateMiles = loads
      .flatMap(load => {
        const tonu = isTonuLoad(load);
        const driver = drivers.find(d => d.id === load.driverId);
        const truck = trucks.find(t => t.id === load.truckId);
        const isCompanyTruck = !!truck && truck.ownership !== 'owner_operator' && truck.ownerType !== 'owner_operator';
        const segments = load.stateMiles && load.stateMiles.length > 0
          ? load.stateMiles
          : [{ state: '', miles: getLoadMiles(load) }];
        return segments.map(sm => ({
          date: (tonu ? load.pickupDate : load.deliveryDate) || load.pickupDate || load.deliveryDate || '',
          state: sm.state, miles: sm.miles,
          loadId: load.id, status: tonu ? LoadStatus.TONU : load.status, isOwnerOperator: driver?.type === 'OwnerOperator', isCompanyTruck,
        }));
      })
      .concat(buildEmptyMoveIftaRows(trips || [], drivers, trucks))
      .filter(r => r.date);
    // Rejected fuel never counts; a driver's own report counts once approved.
    const fuelPurchases = expenses.filter(e => e.type === 'fuel' && e.status !== 'rejected' && !(e.submittedByDriver && e.status !== 'approved')).map(e => ({
      date: e.date, state: (e as unknown as { state?: string }).state, gallons: e.gallons,
      cost: e.amount, paidBy: e.paidBy === 'owner_operator' ? 'owner_operator' as const : 'company' as const,
      // Fuel for an O/O driver goes with the O/O's miles (not company IFTA), even if the company paid it.
      isOwnerOperator: drivers.find(d => d.id === e.driverId)?.type === 'OwnerOperator',
    }));
    return calculateIFTAReturn({ quarter, year, rates: getIFTARatesForQuarter(companyProfile, quarter, year), stateMiles, fuelPurchases });
  }, [loads, expenses, drivers, trucks, trips, quarter, year, companyProfile.iftaRates, companyProfile.iftaRateTables]);

  // Print uses this same table. Never show a provisional amount as a filing total.
  const readiness = report.warnings.length ? 'missing-data'
    : !(report.totalMiles > 0) ? 'no-miles'
    : !(report.totalGallons > 0) ? 'no-fuel'
    : 'ready';
  const ready = readiness === 'ready';

  const exportCsv = () => {
    const csv = rowsToCsv([
      ...(!ready ? [['INCOMPLETE - DO NOT FILE', readiness]] : []),
      ['State', 'Taxable Miles', 'Taxable Gallons', 'Tax Paid Gallons', 'Net Gallons', 'Rate', 'Tax Due'],
      ...report.states.map(s => [s.state, s.taxableMiles, ready ? s.taxableGallons : '', s.taxPaidGallons,
        ready ? s.netGallons : '', s.rate, ready ? s.taxDue : '']),
      ...(ready ? [['TOTAL', report.totalMiles, '', report.totalGallons, '', '', report.totalDue]] : []),
    ]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `ifta-${quarter}-${year}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  return (
    <div className="mt-6 bg-white rounded-lg border border-slate-200 p-6 space-y-4">
      {/* Filing status: what is missing, or ready with the amount */}
      {readiness === 'missing-data' ? (
        <div role="status" className="rounded-xl border border-red-300 bg-red-50 p-4">
          <p className="font-bold text-red-700">INCOMPLETE - DO NOT FILE</p>
          <p className="text-sm text-red-700 mt-1">
            {report.warnings.length} {report.warnings.length === 1 ? 'item needs' : 'items need'} fixing before {quarter} {year} can be filed. See "Missing IFTA data" below.
          </p>
        </div>
      ) : readiness === 'no-miles' ? (
        <div role="status" className="rounded-xl border border-slate-300 bg-slate-50 p-4">
          <p className="font-bold text-slate-700">No miles in {quarter} {year}</p>
          <p className="text-sm text-slate-600 mt-1">
            No delivered loads with miles in this quarter, so there is nothing to file yet. Pick another quarter or year above.
          </p>
        </div>
      ) : readiness === 'no-fuel' ? (
        <div role="status" className="rounded-xl border border-amber-300 bg-amber-50 p-4">
          <p className="font-bold text-amber-800">Not ready yet: no fuel purchases in {quarter} {year}</p>
          <p className="text-sm text-amber-800 mt-1">
            There are {report.totalMiles.toLocaleString()} miles but no fuel purchases with gallons, so MPG and tax cannot be worked out. Enter the quarter's fuel (with state and gallons) first.
          </p>
        </div>
      ) : (
        <div role="status" className="rounded-xl border border-green-300 bg-green-50 p-4">
          <p className="font-bold text-green-800">Ready to file: {quarter} {year}</p>
          <p className="text-sm text-green-800 mt-1">
            Every load has state miles, every fuel purchase has a state and gallons, and every state has a rate.
            Total {report.totalDue >= 0 ? 'due' : 'credit'}: ${Math.abs(report.totalDue).toFixed(2)}.
          </p>
        </div>
      )}
      <div className="flex flex-wrap items-center gap-3">
        <h3 className="text-lg font-semibold">IFTA Fuel Tax</h3>
        {!controlledQuarter && <select value={quarter} onChange={e => setQuarter(e.target.value as never)} className="border rounded px-2 py-1">
          {['Q1','Q2','Q3','Q4'].map(q => <option key={q}>{q}</option>)}
        </select>}
        {!controlledYear && <input type="number" value={year} onChange={e => setYear(Number(e.target.value) || now.getFullYear())} className="border rounded px-2 py-1 w-24" />}
        {controlledQuarter && <span className="text-sm text-slate-600">{quarter} {year}</span>}
        <button onClick={exportCsv} className="px-3 py-1 border rounded">Export CSV</button>
        <button onClick={() => window.print()} className="px-3 py-1 border rounded">Print</button>
      </div>
      <p className="text-xs text-slate-500">Rates: {report.source} ({report.effectiveDate})</p>
      <div className="overflow-x-auto rounded-lg border border-slate-200">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
            <tr><th className="text-left py-2 px-3">State</th><th className="text-right py-2 px-3">Miles</th><th className="text-right py-2 px-3">Taxable Gal</th><th className="text-right py-2 px-3">Tax Paid</th><th className="text-right py-2 px-3">Net</th><th className="text-right py-2 px-3">Rate</th><th className="text-right py-2 px-3">Tax Due</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 tabular-nums">{report.states.map(s => (
            <tr key={s.state}>
              <td className="py-1.5 px-3 font-medium">{s.state}</td><td className="py-1.5 px-3 text-right">{s.taxableMiles}</td><td className="py-1.5 px-3 text-right">{ready ? s.taxableGallons : 'N/A'}</td><td className="py-1.5 px-3 text-right">{s.taxPaidGallons}</td><td className="py-1.5 px-3 text-right">{ready ? s.netGallons : 'N/A'}</td><td className="py-1.5 px-3 text-right">{s.rate}</td>
              <td className={`py-1.5 px-3 text-right font-medium ${s.taxDue < 0 ? 'text-green-700' : ''}`}>{ready ? '$' + s.taxDue.toFixed(2) : 'N/A'}</td>
            </tr>
          ))}</tbody>
        </table>
      </div>
      {ready && <div className="font-semibold">Total {report.totalDue >= 0 ? 'due' : 'credit'}: ${Math.abs(report.totalDue).toFixed(2)} (MPG {report.mpg.toFixed(2)})</div>}
      {report.excludedMiles.length > 0 && (
        <div className="text-sm text-slate-600 space-y-0.5" data-testid="ifta-excluded">
          <div className="font-medium">Not in company IFTA: {report.excludedMiles.reduce((sum, r) => sum + r.miles, 0).toLocaleString(undefined, { maximumFractionDigits: 0 })} miles</div>
          {report.excludedMiles.map(r => (
            <div key={r.reason}>{r.reason}: {r.miles.toLocaleString(undefined, { maximumFractionDigits: 0 })} mi</div>
          ))}
        </div>
      )}
      {report.warnings.length > 0 && <div className="rounded border border-amber-300 bg-amber-50 p-3 text-sm text-amber-800"><strong>Missing IFTA data:</strong><ul className="list-disc pl-5">{report.warnings.map((w, i) => <li key={i}>{w}</li>)}</ul></div>}
    </div>
  );
};
export default IFTAReportPanel;
