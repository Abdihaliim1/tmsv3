import React, { useEffect, useMemo, useRef, useState } from 'react';
import { searchEverything, filterSearchByRole, groupSearchResults, GlobalSearchResult } from '../services/globalSearch';
import { useTMS } from '../context/TMSContext';
import { useAuth } from '../context/AuthContext';
import { PageType } from '../App';

export const GlobalSearch: React.FC<{ onClose: () => void; onNavigate: (page: PageType) => void }> = ({ onClose, onNavigate }) => {
  const { loads, invoices, settlements, employees, trucks, trailers, brokers, customers } = useTMS();
  const { user } = useAuth();
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  // A driver's loads are matched by his employee record, which is linked to his login.
  const ownDriverId = employees.find(e => e.linkedUserId && e.linkedUserId === user?.uid)?.id;
  const results = useMemo(() => filterSearchByRole(
    searchEverything({ query, loads, invoices, settlements, employees, trucks, trailers, brokers: brokers as Array<{ id: string; name: string }>, customers: customers as Array<{ id: string; name: string }> }),
    user?.role, ownDriverId, loads,
  ), [query, loads, invoices, settlements, employees, trucks, trailers, brokers, customers, user?.role, ownDriverId]);
  const groups = useMemo(() => groupSearchResults(results), [results]);
  useEffect(() => { inputRef.current?.focus(); }, []);
  useEffect(() => { setIndex(0); }, [query]);
  const choose = (r: GlobalSearchResult) => {
    if (r.type === 'Load' && r.loadId) sessionStorage.setItem('openLoadId', r.loadId);
    onNavigate(r.page as PageType);
    onClose();
  };
  return (
    <div className="fixed inset-0 z-[10000] bg-black/40 flex items-start justify-center pt-24" onMouseDown={onClose}>
      <div className="bg-white w-full max-w-2xl rounded-xl shadow-2xl overflow-hidden" onMouseDown={e => e.stopPropagation()}>
        <div className="p-4 border-b">
          <label htmlFor="global-search-input" className="block text-xs font-medium text-slate-500 mb-1">Search everything</label>
          <input id="global-search-input" ref={inputRef} value={query} onChange={e => setQuery(e.target.value)} onKeyDown={e => {
            if (e.key === 'Escape') onClose();
            if (e.key === 'ArrowDown') { e.preventDefault(); setIndex(i => Math.min(i + 1, results.length - 1)); }
            if (e.key === 'ArrowUp') { e.preventDefault(); setIndex(i => Math.max(i - 1, 0)); }
            if (e.key === 'Enter' && results[index]) { e.preventDefault(); choose(results[index]); }
          }} placeholder="Load, PO, BOL, invoice, settlement, driver, broker, customer, truck, trailer" className="w-full border rounded px-3 py-2" />
        </div>
        <div className="max-h-[55vh] overflow-y-auto p-2" role="listbox" aria-label="Search results">
          {query && results.length === 0 && <p className="p-4 text-sm text-slate-500">No results.</p>}
          {groups.map(g => (
            <div key={g.type} role="group" aria-label={`${g.type} results`}>
              <div className="px-3 pt-2 pb-1 text-xs font-semibold uppercase tracking-wide text-slate-400">{g.type}s</div>
              {g.items.map(r => (
                <button key={`${r.type}-${r.id}`} role="option" aria-selected={r.index === index} onMouseEnter={() => setIndex(r.index)} onClick={() => choose(r)} className={`w-full text-left px-3 py-2 rounded ${r.index === index ? 'bg-blue-50' : ''}`}>
                  <span className="font-medium text-slate-800">{r.label}</span>
                  {r.sublabel ? <span className="text-sm text-slate-500 ml-2">{r.sublabel}</span> : null}
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
