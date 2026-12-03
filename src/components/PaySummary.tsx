import React from 'react';
export const PaySummary: React.FC<{ selectedLoadCount: number; children: React.ReactNode }> = ({ selectedLoadCount, children }) => {
  if (selectedLoadCount === 0) {
    return <p className="text-sm text-slate-500">Select loads to see pay.</p>;
  }
  return <>{children}</>;
};
export default PaySummary;
