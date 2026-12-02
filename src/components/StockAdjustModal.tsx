import React, { useState } from 'react';
import { AlertCircle, ArrowDownRight, ArrowUpRight, X } from 'lucide-react';
import { VALIDATION_LIMITS, type MovementType, type Product, type StockAdjustmentInput } from '../types/inventory';
import { extractFriendlyErrorMessage } from '../services/firebase';

interface StockAdjustModalProps {
  product: Product;
  onClose: () => void;
  onAdjust: (input: StockAdjustmentInput) => Promise<void>;
}

export const StockAdjustModal: React.FC<StockAdjustModalProps> = ({
  product,
  onClose,
  onAdjust,
}) => {
  const [type, setType] = useState<MovementType>('in');
  const [amountStr, setAmountStr] = useState('1');
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const parsedAmount = Number(amountStr);
  const isValidInt = Number.isInteger(parsedAmount) && parsedAmount >= 1;
  const projectedQuantity = isValidInt
    ? type === 'in'
      ? product.quantity + parsedAmount
      : product.quantity - parsedAmount
    : product.quantity;
  const wouldGoNegative = type === 'out' && isValidInt && projectedQuantity < 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!isValidInt) {
      setError('Enter a whole number quantity of at least 1.');
      return;
    }

    if (wouldGoNegative) {
      setError(
        `Cannot decrease stock by ${parsedAmount}. Available quantity is ${product.quantity}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onAdjust({
        productId: product.id,
        type,
        quantityChange: parsedAmount,
        note: note.trim(),
      });
      onClose();
    } catch (err) {
      setError(extractFriendlyErrorMessage(err));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="stock-adjust-title"
        className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h2 id="stock-adjust-title" className="font-display text-base font-semibold text-slate-900">
              Adjust Stock Level
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {product.name} · <span className="font-mono">{product.sku}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {/* Movement Type Segmented Control */}
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1.5">
              Adjustment Direction
            </span>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => {
                  setType('in');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  type === 'in'
                    ? 'bg-white text-indigo-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowUpRight className="w-3.5 h-3.5" />
                <span>Increase Stock (+)</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('out');
                  setError(null);
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                  type === 'out'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <ArrowDownRight className="w-3.5 h-3.5" />
                <span>Decrease Stock (-)</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label htmlFor="modal-adjust-qty" className="block text-xs font-medium text-slate-700 mb-1.5">
                Quantity Change
              </label>
              <input
                id="modal-adjust-qty"
                type="number"
                min="1"
                step="1"
                value={amountStr}
                onChange={(e) => {
                  setAmountStr(e.target.value);
                  setError(null);
                }}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
            </div>

            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1.5">
                Resulting Stock
              </span>
              <div className="h-[38px] px-3.5 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-sm font-mono tabular-nums">
                <span className="text-slate-500">{product.quantity}</span>
                <span className="text-slate-400">→</span>
                <span
                  className={
                    wouldGoNegative
                      ? 'font-semibold text-rose-600'
                      : projectedQuantity <= product.lowStockThreshold
                      ? 'font-semibold text-amber-700'
                      : 'font-semibold text-slate-900'
                  }
                >
                  {projectedQuantity}
                </span>
              </div>
            </div>
          </div>

          <div>
            <label htmlFor="modal-adjust-note" className="block text-xs font-medium text-slate-700 mb-1.5">
              Movement Note
            </label>
            <input
              id="modal-adjust-note"
              type="text"
              maxLength={VALIDATION_LIMITS.NOTE_MAX}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder={
                type === 'in' ? 'e.g., Supplier restock PO-842' : 'e.g., Customer order #1094'
              }
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
          </div>

          {(error || wouldGoNegative) && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>
                {error ||
                  `Stock cannot become negative. Available quantity: ${product.quantity} units.`}
              </span>
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting || wouldGoNegative || !isValidInt}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSubmitting ? 'Recording...' : 'Confirm Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
