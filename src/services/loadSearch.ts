import { Load } from '../types';
const lower = (v: unknown) => String(v ?? '').toLowerCase();
export function filterLoadsBySearch(loads: Load[], term: string): Load[] {
  if (!term) return loads;
  const t = term.toLowerCase();
  return loads.filter(load =>
    lower(load.customerName).includes(t) ||
    lower(load.loadNumber).includes(t) ||
    lower(load.originCity).includes(t) ||
    lower(load.destCity).includes(t)
  );
}
