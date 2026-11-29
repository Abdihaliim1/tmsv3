import React, { useEffect, useState } from 'react';
import { useCompany } from '../context/CompanyContext';
import { defaultIFTARates, IFTARateTable } from '../services/iftaRates';

const STATES = ['AL','AZ','AR','CA','CO','CT','DE','FL','GA','ID','IL','IN','IA','KS','KY','LA','ME','MD','MA','MI','MN','MS','MO','MT','NE','NV','NH','NJ','NM','NY','NC','ND','OH','OK','OR','PA','RI','SC','SD','TN','TX','UT','VT','VA','WA','WV','WI','WY'];

const IFTARatesSettings: React.FC = () => {
  const { companyProfile, updateCompanyProfile } = useCompany();
  const [table, setTable] = useState<IFTARateTable>(companyProfile.iftaRates || defaultIFTARates());
  const [saved, setSaved] = useState(false);
  useEffect(() => { if (companyProfile.iftaRates) setTable(companyProfile.iftaRates); }, [companyProfile.iftaRates]);
  const save = async () => {
    await updateCompanyProfile({ iftaRates: table });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };
  return (
    <div className="border-t border-slate-200 pt-4">
      <h3 className="text-lg font-semibold text-slate-900 mb-1">IFTA Fuel Tax Rates</h3>
      <p className="text-sm text-slate-600 mb-4">Cents per gallon for {table.quarter} {table.year}. Source: {table.source} ({table.effectiveDate})</p>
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
          const file = e.target.files?.[0];
          if (!file) return;
          const text = await file.text();
          const next = { ...table, rates: { ...table.rates } };
          text.split(/\r?\n/).forEach(line => {
            const [state, rate] = line.split(',').map(v => v.trim());
            if (/^[A-Za-z]{2}$/.test(state) && Number.isFinite(Number(rate))) {
              next.rates[state.toUpperCase()] = Number(rate);
            }
          });
          setTable(next);
          e.currentTarget.value = '';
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
