import React from 'react';
import { Download, Printer, RefreshCw } from 'lucide-react';
import { Settlement } from '../types';
import { exportSettlementsAction, printSettlementsAction, refreshSettlementsAction } from '../services/settlementTableActions';

export const SettlementTableActions: React.FC<{ rows: Settlement[] }> = ({ rows }) => (
  <div className="flex items-center gap-4">
    <button onClick={() => exportSettlementsAction(rows)} className="text-slate-600 hover:text-slate-800 flex items-center gap-2">
      <Download size={18} /> Export
    </button>
    <button onClick={() => printSettlementsAction(rows)} className="text-slate-600 hover:text-slate-800 flex items-center gap-2">
      <Printer size={18} /> Print All
    </button>
    <button onClick={() => refreshSettlementsAction()} className="text-green-600 hover:text-green-800 flex items-center gap-2">
      <RefreshCw size={18} /> Refresh
    </button>
  </div>
);
export default SettlementTableActions;
