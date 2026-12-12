import { canAccessPage } from './rbac';
import type { UserRole } from './rbac';
import { Invoice, Load, Settlement, Employee, Truck, Trailer } from '../types';

export type GlobalSearchResult = { type: string; id: string; label: string; sublabel?: string; page: string; loadId?: string };
const norm = (v: unknown) => String(v ?? '').toLowerCase().replace(/\s+/g, '');

export function searchEverything(input: {
  query: string;
  loads?: Load[];
  invoices?: Invoice[];
  settlements?: Settlement[];
  employees?: Employee[];
  trucks?: Truck[];
  trailers?: Trailer[];
  brokers?: Array<{ id: string; name: string }>;
  customers?: Array<{ id: string; name: string }>;
}): GlobalSearchResult[] {
  const q = norm(input.query);
  if (!q) return [];
  const out: GlobalSearchResult[] = [];
  const hit = (...vals: unknown[]) => vals.some(v => norm(v).includes(q));
  (input.loads || []).forEach(l => { if (hit(l.loadNumber, l.poNumber, l.bolNumber, l.customerName, l.brokerName)) out.push({ type:'Load', id:l.id, label:l.loadNumber || l.id, sublabel:[l.originCity, l.destCity].filter(Boolean).join(' to '), page:'Loads', loadId:l.id }); });
  (input.invoices || []).forEach(i => { if (hit(i.invoiceNumber, i.customerName)) out.push({ type:'Invoice', id:i.id, label:i.invoiceNumber || i.id, sublabel:i.customerName, page:'Invoices' }); });
  (input.settlements || []).forEach(s => { if (hit(s.settlementNumber, s.driverName)) out.push({ type:'Settlement', id:s.id, label:s.settlementNumber || s.id, sublabel:s.driverName, page:'Settlements' }); });
  (input.employees || []).forEach(e => { if (hit(e.firstName, e.lastName, `${e.firstName} ${e.lastName}`)) out.push({ type:e.employeeType === 'dispatcher' ? 'Dispatcher' : 'Driver', id:e.id, label:`${e.firstName} ${e.lastName}`.trim(), page: e.employeeType === 'dispatcher' ? 'SettingsMore' : 'Drivers' }); });
  (input.trucks || []).forEach(t => { if (hit(t.number, t.truckNumber)) out.push({ type:'Truck', id:t.id, label:String(t.number || t.truckNumber || t.id), page:'SettingsMore' }); });
  (input.trailers || []).forEach(t => { if (hit(t.trailerNumber, t.number)) out.push({ type:'Trailer', id:t.id, label:String(t.trailerNumber || t.number || t.id), page:'SettingsMore' }); });
  (input.brokers || []).forEach(b => { if (hit(b.name)) out.push({ type:'Broker', id:b.id, label:b.name, page:'SettingsMore' }); });
  (input.customers || []).forEach(c => { if (hit(c.name)) out.push({ type:'Customer', id:c.id, label:c.name, page:'Invoices' }); });
  return out.slice(0, 20);
}

/**
 * Results the role may open: the target page must be allowed for the role
 * (canAccessPage), and a driver only gets his own loads. `driverId` is the
 * signed-in driver's employee id (not the login uid).
 */
export function filterSearchByRole(results: GlobalSearchResult[], role?: string, driverId?: string, loads: Load[] = []): GlobalSearchResult[] {
  if (role) results = results.filter(r => canAccessPage(role as UserRole, r.page));
  if (role !== 'driver' && role !== 'viewer') return results;
  if (role === 'viewer') return results.filter(r => r.type !== 'Settlement');
  return results.filter(r => r.type !== 'Settlement' && (r.type !== 'Load' || loads.find(l => l.id === r.loadId)?.driverId === driverId));
}

/** Results grouped by type, in the order they were found, for section headings. */
export function groupSearchResults(results: GlobalSearchResult[]): Array<{ type: string; items: Array<GlobalSearchResult & { index: number }> }> {
  const groups: Array<{ type: string; items: Array<GlobalSearchResult & { index: number }> }> = [];
  results.forEach((r, index) => {
    let g = groups.find(x => x.type === r.type);
    if (!g) { g = { type: r.type, items: [] }; groups.push(g); }
    g.items.push({ ...r, index });
  });
  return groups;
}
