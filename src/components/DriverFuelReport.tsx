import React, { useMemo, useState } from 'react';
import { uploadReceipt } from '../services/privateFiles';
import { Fuel, X } from 'lucide-react';
import { useTMS } from '../context/TMSContext';
import { useAuth } from '../context/AuthContext';
import { useOptionalTenant } from '../context/TenantContext';
import { storage } from '../lib/firebase';
import { alertOnce } from '../services/notifications';
import { getTodayDateString, tryParseDateOnlyLocal } from '../utils/dateOnly';

/**
 * A driver reports a fuel stop from the phone: state, gallons, amount and a
 * receipt photo or PDF. It is saved as pending and counts in IFTA and the P&L
 * only after an admin or accountant approves it on the Expenses page.
 */
export function validateDriverFuelReport(f: { date: string; state: string; gallons: string; amount: string }): string | null {
  if (!f.date) return 'Date is required.';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(f.date) || !tryParseDateOnlyLocal(f.date)) return 'Enter a valid date.';
  if (!/^[A-Za-z]{2}$/.test(f.state.trim())) return 'State must be 2 letters, for example TX.';
  const g = Number(f.gallons);
  if (!(g > 0) || g > 400) return 'Gallons must be more than 0 and at most 400 for one fill.';
  const a = Number(f.amount);
  if (!(a > 0) || a > 3000) return 'Amount must be more than $0 and at most $3,000 for one fill.';
  return null;
}

const DriverFuelReport: React.FC = () => {
  const { employees, trucks, expenses, addExpense } = useTMS();
  const { user } = useAuth();
  const tenant = useOptionalTenant()?.activeTenantId;
  // A driver sees only their own employee record (linked to this login).
  const me = user?.role === 'driver' && user.uid
    ? employees.find(e => e.linkedUserId === user.uid)
    : undefined;
  const myTruckId = me?.currentTruckId || me?.truckId;
  const myTruck = myTruckId ? trucks.find(t => t.id === myTruckId) : undefined;
  const [open, setOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const empty = { date: getTodayDateString(), state: '', city: '', gallons: '', amount: '', receipt: '', paidBy: 'company' as 'company' | 'owner_operator' };
  const [form, setForm] = useState(empty);
  const mine = useMemo(
    () => expenses.filter(e => e.type === 'fuel' && me && e.driverId === me.id && (e as { submittedByDriver?: boolean }).submittedByDriver).slice(0, 5),
    [expenses, me]
  );

  if (!me) return null;
  const isOO = me.type === 'OwnerOperator';

  const save = async () => {
    if (!myTruck || saving || uploading) return;
    const problem = validateDriverFuelReport(form);
    if (problem) { setError(problem); return; }
    setSaving(true);
    setError(null);
    try {
      await addExpense({
        type: 'fuel',
        category: 'fuel',
        date: form.date,
        state: form.state.trim().toUpperCase(),
        gallons: Number(form.gallons),
        amount: Number(form.amount),
        description: `Fuel ${form.city ? `${form.city.trim()}, ` : ''}${form.state.trim().toUpperCase()} (driver report)`,
        ...(form.city.trim() && { vendor: form.city.trim() }),
        driverId: me.id,
        driverName: `${me.firstName || ''} ${me.lastName || ''}`.trim(),
        truckId: myTruck.id,
        ...(myTruck.number && { truckNumber: myTruck.number }),
        paidBy: isOO ? form.paidBy : 'company',
        ...(form.receipt && { receipt: form.receipt }),
        status: 'pending',
        submittedByDriver: true,
      });
      setForm(empty);
      setOpen(false);
    } catch (e) {
      alertOnce(e, e instanceof Error ? e.message : 'Could not save the fuel stop.');
    } finally {
      setSaving(false);
    }
  };

  const upload = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const receipt = await uploadReceipt(storage, tenant, user?.uid, file);
      setForm(f => ({ ...f, receipt }));
    } catch {
      setError('Receipt upload failed. Choose a photo or PDF smaller than 25 MB.');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm p-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-bold text-slate-900">Fuel stops</h2>
          <p className="text-sm text-slate-500">Report every fill with state and gallons, for IFTA.</p>
        </div>
        {myTruck ? <button type="button" onClick={() => { setError(null); setOpen(true); }} className="px-4 py-2 bg-blue-600 text-white rounded-lg flex items-center gap-2">
          <Fuel size={16} /> Report a fuel stop
        </button> : (
          <p className="text-sm text-slate-600">Ask dispatch to assign a truck before reporting fuel.</p>
        )}
      </div>
      {mine.length > 0 && (
        <ul className="mt-3 divide-y divide-slate-100 text-sm" aria-label="My recent fuel reports">
          {mine.map(e => (
            <li key={e.id} className="py-2 flex justify-between gap-2">
              <span>{e.date} · {e.state} · {e.gallons} gal · ${Number(e.amount).toFixed(2)}</span>
              <span className={e.status === 'approved' ? 'text-green-700' : e.status === 'rejected' ? 'text-red-700' : 'text-amber-700'}>
                {e.status === 'approved' ? 'Approved' : e.status === 'rejected' ? 'Rejected' : 'Waiting for approval'}
              </span>
            </li>
          ))}
        </ul>
      )}
      {open && myTruck && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div role="dialog" aria-modal="true" aria-label="Report a fuel stop" className="bg-white rounded-xl w-full max-w-md p-5 space-y-3 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-center">
              <h3 className="text-lg font-semibold">Report a fuel stop</h3>
              <button type="button" aria-label="Close" onClick={() => setOpen(false)}><X size={20} /></button>
            </div>
            {error && <p role="alert" className="text-sm text-red-700 bg-red-50 border border-red-200 rounded p-2">{error}</p>}
            <label className="block text-sm">Date
              <input type="date" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
            </label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block text-sm">State
                <input value={form.state} maxLength={2} placeholder="TX" onChange={e => setForm({ ...form, state: e.target.value.toUpperCase() })} className="mt-1 w-full border rounded px-3 py-2" />
              </label>
              <label className="block text-sm">City
                <input value={form.city} placeholder="Amarillo" onChange={e => setForm({ ...form, city: e.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
              </label>
              <label className="block text-sm">Gallons
                <input type="number" inputMode="decimal" min="0.001" max="400" step="0.001" value={form.gallons} onChange={e => setForm({ ...form, gallons: e.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
              </label>
              <label className="block text-sm">Amount ($)
                <input type="number" inputMode="decimal" min="0.01" max="3000" step="0.01" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} className="mt-1 w-full border rounded px-3 py-2" />
              </label>
            </div>
            {isOO && (
              <label className="block text-sm">Paid with
                <select value={form.paidBy} onChange={e => setForm({ ...form, paidBy: e.target.value as 'company' | 'owner_operator' })} className="mt-1 w-full border rounded px-3 py-2">
                  <option value="company">Company fuel card</option>
                  <option value="owner_operator">My own money</option>
                </select>
              </label>
            )}
            <p className="text-sm text-slate-600">Truck: {myTruck?.number || 'not assigned'}</p>
            <label className="block text-sm">Receipt photo or PDF
              <input type="file" accept="image/*,application/pdf" capture="environment" onChange={e => void upload(e.target.files?.[0])} className="mt-1 w-full text-sm" />
            </label>
            {uploading && <p className="text-sm text-slate-500">Uploading receipt…</p>}
            {form.receipt && <p className="text-sm text-green-700">Receipt attached.</p>}
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setOpen(false)} className="px-4 py-2 border rounded-lg">Cancel</button>
              <button type="button" disabled={saving || uploading} onClick={() => void save()} className="px-4 py-2 bg-blue-600 text-white rounded-lg disabled:opacity-50">
                {saving ? 'Sending…' : 'Send for approval'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DriverFuelReport;
