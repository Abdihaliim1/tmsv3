import React, { useMemo, useState } from 'react';
import { useTMS } from '../context/TMSContext';
import { useCompany } from '../context/CompanyContext';
import { calculateIFTAReturn } from '../services/iftaService';
import { buildEmptyMoveIftaRows } from '../services/emptyMoveMiles';
import { getIFTARatesForQuarter } from '../services/iftaRates';
import { rowsToCsv } from '../services/dataSafety';
import { getLoadMiles } from '../services/businessLogic';

const IFTAReportPanel: React.FC<{ quarter?: 'Q1'|'Q2'|'Q3'|'Q4'; year?: number }> = ({ quarter: controlledQuarter, year: controlledYear }) => {
  const { loads, expenses, drivers, trucks, trips } = useTMS();
  const { companyProfile } = useCompany();
  const now = new Date();
  const [quarter, setQuarter] = useState<'Q1'|'Q2'|'Q3'|'Q4'>(controlledQuarter || (`Q${Math.floor(now.getMonth()/3)+1}` as never));
  const [year, setYear] = useState(controlledYear || now.getFullYear());
  React.useEffect(() => { if (controlledQuarter) setQuarter(controlledQuarter); }, [controlledQuarter]);
  React.useEffect(() => { if (controlledYear) setYear(controlledYear); }, [controlledYear]);
  const report = useMemo(() => {
    const revenueStatuses = ['delivered','delivered_with_bol','invoiced','paid','completed'];
    const stateMiles = loads
      .flatMap(load => {
        const driver = drivers.find(d => d.id === load.driverId);
        const truck = trucks.find(t => t.id === load.truckId);
        const isCompanyTruck = !!truck && truck.ownership !== 'owner_operator' && truck.ownerType !== 'owner_operator';
        const segments = load.stateMiles && load.stateMiles.length > 0
          ? load.stateMiles
          : [{ state: '', miles: getLoadMiles(load) }];
        return segments.map(sm => ({
          date: load.deliveryDate || load.pickupDate || '', state: sm.state, miles: sm.miles,
          loadId: load.id, status: load.status, isOwnerOperator: driver?.type === 'OwnerOperator', isCompanyTruck,
        }));
      })
      .concat(buildEmptyMoveIftaRows(trips || [], drivers, trucks))
      .filter(r => r.date);
    const fuelPurchases = expenses.filter(e => e.type === 'fuel').map(e => ({
      date: e.date, state: (e as unknown as { state?: string }).state, gallons: e.gallons,
      cost: e.amount, paidBy: e.paidBy === 'owner_operator' ? 'owner_operator' as const : 'company' as const,
      // Fuel for an O/O driver goes with the O/O's miles (not company IFTA), even if the company paid it.
      isOwnerOperator: drivers.find(d => d.id === e.driverId)?.type === 'OwnerOperator',
    }));
    return calculateIFTAReturn({ quarter, year, rates: getIFTARatesForQuarter(companyProfile, quarter, year), stateMiles, fuelPurchases });
  }, [loads, expenses, drivers, trucks, trips, quarter, year, companyProfile.iftaRates, companyProfile.iftaRateTables]);

  const exportCsv = () => {
    const incomplete = report.warnings.length > 0;
    const csv = rowsToCsv([
      ...(incomplete ? [['INCOMPLETE - DO NOT FILE']] : []),
      ['State', 'Taxable Miles', 'Taxable Gallons', 'Tax Paid Gallons', 'Net Gallons', 'Rate', 'Tax Due'],
      ...report.states.map(s => [s.state, s.taxableMiles, s.taxableGallons, s.taxPaidGallons, s.netGallons, s.rate, s.taxDue]),
      ['TOTAL', report.totalMiles, '', '', '', '', report.totalDue],
    ]);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `ifta-${quarter}-${year}.csv`;
    a.click();
  };

  return (
    <div className="mt-6 bg-white rounded-lg border border-slate-200 p-6 space-y-4">
      {report.warnings.length > 0 && <div className="rounded border border-red-400 bg-red-50 p-3 font-bold text-red-700">INCOMPLETE - DO NOT FILE</div>}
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
      <table className="w-full text-sm">
        <thead><tr className="text-left border-b"><th>State</th><th>Miles</th><th>Taxable Gal</th><th>Tax Paid</th><th>Net</th><th>Rate</th><th>Tax Due</th></tr></thead>
        <tbody>{report.states.map(s => <tr key={s.state}><td>{s.state}</td><td>{s.taxableMiles}</td><td>{s.taxableGallons}</td><td>{s.taxPaidGallons}</td><td>{s.netGallons}</td><td>{s.rate}</td><td>${s.taxDue.toFixed(2)}</td></tr>)}</tbody>
      </table>
      <div className="font-semibold">Total {report.totalDue >= 0 ? 'due' : 'credit'}: ${Math.abs(report.totalDue).toFixed(2)} (MPG {report.mpg.toFixed(2)})</div>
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
