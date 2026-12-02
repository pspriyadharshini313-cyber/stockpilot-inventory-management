import React from 'react';
import { AlertTriangle, CheckCircle2, XCircle } from 'lucide-react';
import { getStockStatusLabel, type StockStatus } from '../types/inventory';

interface StockStatusLabelProps {
  status: StockStatus;
}

export const StockStatusLabel: React.FC<StockStatusLabelProps> = ({ status }) => {
  const label = getStockStatusLabel(status);

  if (status === 'out-of-stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-rose-700 whitespace-nowrap">
        <XCircle className="w-3.5 h-3.5 text-rose-600 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  if (status === 'low-stock') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-700 whitespace-nowrap">
        <AlertTriangle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
        <span>{label}</span>
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-emerald-700 whitespace-nowrap">
      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
      <span>{label}</span>
    </span>
  );
};
