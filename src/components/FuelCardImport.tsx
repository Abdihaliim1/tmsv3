import React, { useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { MAX_CSV_BYTES, DuplicateExpenseImport } from '../services/importCsv';
import { useTMS } from '../context/TMSContext';
import { parseFuelCardCsv, splitNewFuelRows, FuelCardParse, FuelCardRow } from '../services/fuelCardImport';

/**
 * Import a fuel card statement (CSV). Shows what will be added, what is
 * skipped and why, and what was already imported, before anything is saved.
 * Each diesel line becomes an approved company fuel expense with state and
 * gallons, so IFTA has them.
 */
const FuelCardImport: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { expenses, trucks, drivers, addExpense } = useTMS();
  const [parsed, setParsed] = useState<FuelCardParse | null>(null);
  const readVersion = React.useRef(0);
  const [fileError, setFileError] = useState('');
  const [fileName, setFileName] = useState('');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ added: number; duplicates: number; failed: Array<{ row: number; reason: string }> } | null>(null);

  const existingKeys = useMemo(
    () => new Set(expenses.map(e => (e as { importKey?: string }).importKey).filter((k): k is string => !!k)),
    [expenses]
  );
  const split = useMemo(() => (parsed ? splitNewFuelRows(parsed.rows, existingKeys) : null), [parsed, existingKeys]);

  const truckFor = (r: FuelCardRow) => trucks.find(t => String(t.number || '').trim().toLowerCase() === r.unit.trim().toLowerCase());
  const driverFor = (r: FuelCardRow) => {
    const n = r.driver.trim().toLowerCase();
    return n ? drivers.find(d => `${d.firstName || ''} ${d.lastName || ''}`.trim().toLowerCase() === n) : undefined;
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return;
    const version = ++readVersion.current;
    setResult(null);
    setParsed(null);
    setFileError('');
    setFileName(file.name);
    if (file.size > MAX_CSV_BYTES) {
      setFileError('This statement exceeds 50 MB. Split it into smaller files and try again.');
      return;
    }
    if (!/\.csv$/i.test(file.name) && file.type !== 'text/csv') {
      setParsed({ rows: [], skipped: [], missingColumns: ['a CSV file (in Excel: File > Save As > CSV)'] });
      return;
    }
    try {
      const contents = await file.text();
      if (readVersion.current === version) setParsed(parseFuelCardCsv(contents));
    } catch {
      if (readVersion.current === version) setFileError('Could not read this statement. Check the CSV file and try again.');
    }
  };

  const importRows = async () => {
    if (!split) return;
    setBusy(true);
    const failed: Array<{ row: number; reason: string }> = [];
    let added = 0;
    let duplicates = 0;
    for (const r of split.fresh) {
      const truck = truckFor(r);
      const driver = driverFor(r);
      try {
        await addExpense({
          type: 'fuel', category: 'fuel', status: 'approved', paidBy: 'company',
          date: r.date, state: r.state, gallons: r.gallons, amount: r.amount,
          description: `Fuel card ${r.city ? `${r.city}, ` : ''}${r.state}${r.transactionId ? ` (${r.transactionId})` : ''}`,
          vendor: r.city || undefined,
          truckId: truck?.id, truckNumber: truck?.number || (r.unit || undefined),
          driverId: driver?.id, driverName: driver ? `${driver.firstName || ''} ${driver.lastName || ''}`.trim() : (r.driver || undefined),
          importKey: r.importKey,
        } as never);
        added++;
      } catch (e) {
        if (e instanceof DuplicateExpenseImport) { duplicates++; continue; }
        failed.push({ row: r.row, reason: e instanceof Error ? e.message : 'Could not save' });
      }
    }
    setResult({ added, duplicates, failed });
    setBusy(false);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div role="dialog" aria-modal="true" aria-label="Import fuel card statement" className="bg-white rounded-xl w-full max-w-3xl p-6 space-y-4 max-h-[90vh] overflow-y-auto">
        <div className="flex justify-between items-center">
          <h2 className="text-xl font-semibold">Import fuel card statement</h2>
          <button type="button" aria-label="Close" onClick={onClose}><X size={22} /></button>
        </div>
        <p className="text-sm text-slate-600">
          Export the transactions from your fuel card site (EFS, Comdata, WEX, TCS) as CSV. Each diesel line becomes a fuel purchase
          with its state and gallons for IFTA. DEF, reefer fuel, cash advances and fees are skipped. Lines imported before are not added twice.
        </p>
        <label className="block text-sm font-medium">Statement file (CSV)
          <input type="file" disabled={busy} accept=".csv,text/csv" onChange={e => void readFile(e.target.files?.[0])} className="mt-1 block w-full text-sm" />
        </label>

        {fileError && <p role="alert" className="text-sm text-red-700">{fileError}</p>}
        {parsed && parsed.missingColumns.length > 0 && (
          <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-3">
            {fileName}: could not find {parsed.missingColumns.join(', ')}. The file needs columns for date, state, gallons and amount.
          </p>
        )}

        {split && parsed && parsed.missingColumns.length === 0 && !result && (
          <div className="space-y-3">
            <p role="status" className="text-sm">
              <strong>{split.fresh.length}</strong> to add · {split.duplicates.length} already imported · {parsed.skipped.length} skipped
              {split.fresh.length > 0 && <> · {split.fresh.reduce((s, r) => s + r.gallons, 0).toFixed(3)} gal, ${split.fresh.reduce((s, r) => s + r.amount, 0).toFixed(2)}</>}
            </p>
            {split.fresh.length > 0 && (
              <div className="overflow-x-auto border rounded">
                <table className="w-full text-sm">
                  <thead className="bg-slate-50 text-xs uppercase text-slate-500">
                    <tr><th className="text-left px-2 py-1">Date</th><th className="text-left px-2 py-1">City</th><th className="text-left px-2 py-1">State</th><th className="text-right px-2 py-1">Gallons</th><th className="text-right px-2 py-1">Amount</th><th className="text-left px-2 py-1">Truck</th></tr>
                  </thead>
                  <tbody>{split.fresh.slice(0, 200).map(r => (
                    <tr key={r.importKey} className="border-t">
                      <td className="px-2 py-1">{r.date}</td><td className="px-2 py-1">{r.city}</td><td className="px-2 py-1">{r.state}</td>
                      <td className="px-2 py-1 text-right">{r.gallons}</td><td className="px-2 py-1 text-right">${r.amount.toFixed(2)}</td>
                      <td className="px-2 py-1">{truckFor(r)?.number || (r.unit ? `${r.unit} (not in Fleet)` : '')}</td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
            {parsed.skipped.length > 0 && (
              <details className="text-sm"><summary className="cursor-pointer">Skipped lines ({parsed.skipped.length})</summary>
                <ul className="mt-1 list-disc pl-5">{parsed.skipped.map(s => <li key={s.row}>Line {s.row}: {s.reason}</li>)}</ul>
              </details>
            )}
            <div className="flex justify-end gap-2">
              <button type="button" onClick={onClose} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="button" disabled={busy || split.fresh.length === 0} onClick={() => void importRows()} className="px-4 py-2 bg-blue-600 text-white rounded-lg disabled:opacity-50">
                {busy ? 'Importing…' : `Import ${split.fresh.length} fuel purchases`}
              </button>
            </div>
          </div>
        )}

        {result && (
          <div role="status" className="text-sm space-y-2">
            <p className="text-green-700 font-medium">Added {result.added} fuel purchases.</p>
            {result.duplicates > 0 && <p>{result.duplicates} already imported during this upload. Skipped.</p>}
            {result.failed.length > 0 && (
              <ul className="list-disc pl-5 text-red-700">{result.failed.map(f => <li key={f.row}>Line {f.row}: {f.reason}</li>)}</ul>
            )}
            <div className="flex justify-end"><button type="button" onClick={onClose} className="px-4 py-2 bg-blue-600 text-white rounded-lg">Done</button></div>
          </div>
        )}
      </div>
    </div>
  );
};

export default FuelCardImport;
