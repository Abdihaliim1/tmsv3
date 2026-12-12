import React from 'react';
import { useCompany } from '../context/CompanyContext';
import { closedMonthNames } from '../services/monthClose';

/** Small "Closed" badge for a report period. Shows nothing when no month in it is closed. */
const ClosedMonthBadge: React.FC<{ monthKeys: string[] }> = ({ monthKeys }) => {
  // Reports always render inside the company provider, so useCompany is safe here.
  const profile = useCompany()?.companyProfile;
  const closed = closedMonthNames(profile, monthKeys);
  if (closed.length === 0) return null;
  const all = closed.length === monthKeys.length;
  return (
    <span
      className="inline-flex items-center gap-1 rounded-full border border-slate-300 bg-slate-100 px-2.5 py-0.5 text-xs font-semibold text-slate-700"
      title={`Closed: ${closed.join(', ')}. Numbers in a closed month cannot change until an admin reopens it.`}
    >
      {all ? 'Closed' : `Closed: ${closed.map(n => n.split(' ')[0].slice(0, 3)).join(', ')}`}
    </span>
  );
};

export default ClosedMonthBadge;
