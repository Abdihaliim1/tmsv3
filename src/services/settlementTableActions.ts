import { Settlement } from '../types';
import { downloadCSV, exportSettlementsToCSV } from './exportService';
export function exportSettlementsAction(rows: Settlement[], today = new Date()): boolean {
  if (!rows.length) { alert('No settlements to export.'); return false; }
  const csv = exportSettlementsToCSV(rows);
  const stamp = `${today.getFullYear()}-${String(today.getMonth()+1).padStart(2,'0')}-${String(today.getDate()).padStart(2,'0')}`;
  downloadCSV(csv, `settlements-${stamp}.csv`);
  return true;
}
export function printSettlementsAction(rows: Settlement[], print: () => void = () => window.print()): boolean {
  if (!rows.length) { alert('No settlements to print.'); return false; }
  print();
  return true;
}
export function refreshSettlementsAction(refresh?: () => void, message: (m: string) => void = (m) => alert(m)): void {
  if (refresh) { refresh(); return; }
  message('Settlements are up to date.');
}
