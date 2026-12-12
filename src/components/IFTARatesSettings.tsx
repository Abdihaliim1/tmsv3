import React, { useEffect, useState } from 'react';
import { useCompany } from '../context/CompanyContext';
import { currentQuarter, getIFTARatesForQuarter, iftaQuarterKey, IFTARateTable, IFTAQuarter } from '../services/iftaRates';
import { parseIFTARatesCsv } from '../services/part2T3d';

const STATES = ['AL','AZ','AR','CA','CO','CT','DE','FL','GA','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const IFTARatesSettings: React.FC = () => {
  const { companyProfile, updateCompanyProfile } = useCompany();
  // Owner rule: one rate table per quarter. Pick the quarter, edit, save.
  const [quarter, setQuarter] = useState<IFTAQuarter>(currentQuarter().quarter);
  const [year, setYear] = useState<number>(currentQuarter().year);
  const [table, setTable] = useState<IFTARateTable>(() => getIFTARatesForQuarter(companyProfile, quarter, year));
  const [saved, setSaved] = useState(false);
  useEffect(() => {
    setTable({ ...getIFTARatesForQuarter(companyProfile, quarter, year), quarter, year });
  }, [companyProfile.iftaRates, companyProfile.iftaRateTables, quarter, year]); // eslint-disable-line react-hooks/exhaustive-deps
  const save = async () => {
    const tableToSave = { ...table, quarter, year };
    await updateCompanyProfile({
      iftaRateTables: { ...(companyProfile.iftaRateTables || {}), [iftaQuarterKey(quarter, year)]: tableToSave },
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };
  return (
    <div className="border-t border-slate-200 pt-4">
      <h3 className="text-lg font-semibold text-slate-900 mb-1">IFTA Fuel Tax Rates</h3>
      <div className="flex flex-wrap items-end gap-3 mb-2">
        <label className="text-sm" htmlFor="ifta-rates-quarter"><span className="block text-slate-600">Quarter</span>
          <select id="ifta-rates-quarter" value={quarter} onChange={e => setQuarter(e.target.value as IFTAQuarter)}
            className="mt-1 border border-slate-300 rounded px-2 py-1">
            {(['Q1', 'Q2', 'Q3', 'Q4'] as const).map(q => <option key={q} value={q}>{q}</option>)}
          </select></label>
        <label className="text-sm" htmlFor="ifta-rates-year"><span className="block text-slate-600">Year</span>
          <input id="ifta-rates-year" type="number" min="2000" max="2100" value={year}
            onChange={e => { const y = Number(e.target.value); if (y >= 2000 && y <= 2100) setYear(y); }}
            className="mt-1 w-24 border border-slate-300 rounded px-2 py-1" /></label>
      </div>
      <p className="text-sm text-slate-600 mb-4">Cents per gallon for {quarter} {year}. Each quarter has its own table. Source: {table.source} ({table.effectiveDate})</p>
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {STATES.map(state => (
          <label key={state} className="text-sm">
            <span className="text-slate-600">{state}</span>
            <input type="number" min="0" step="0.01" value={table.rates[state] ?? 0}
              onChange={e => setTable(prev => ({ ...prev, rates: { ...prev.rates, [state]: Number(e.target.value) || 0 } }))}
              className="mt-1 w-full border border-slate-300 rounded px-2 py-1" />
          </label>
        ))}
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
        <label className="text-sm"><span className="text-slate-600">Source</span>
          <input value={table.source} onChange={e => setTable(prev => ({ ...prev, source: e.target.value }))}
            className="mt-1 w-full border border-slate-300 rounded px-2 py-1" /></label>
        <label className="text-sm"><span className="text-slate-600">Effective date</span>
          <input type="date" value={table.effectiveDate} onChange={e => setTable(prev => ({ ...prev, effectiveDate: e.target.value }))}
            className="mt-1 w-full border border-slate-300 rounded px-2 py-1" /></label>
      </div>
      <div className="mt-3">
        <label className="block text-sm text-slate-600 mb-1">Import rates CSV (state,rate in cents per gallon)</label>
        <input type="file" accept=".csv,text/csv" onChange={async e => {
          // Keep the element: React clears currentTarget once the handler awaits.
          const input = e.currentTarget;
          const file = input.files?.[0];
          if (!file) return;
          const text = await file.text();
          const next = parseIFTARatesCsv(text, table);
          setTable(next);
          input.value = '';
        }} className="block text-sm" />
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button type="button" onClick={save} className="px-4 py-2 bg-blue-600 text-white rounded">Save IFTA Rates</button>
        {saved && <span className="text-sm text-green-700">Saved</span>}
      </div>
    </div>
  );
};
export default IFTARatesSettings;
