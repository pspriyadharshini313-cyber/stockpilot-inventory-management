import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  CheckCircle2,
  Search,
} from 'lucide-react';
import {
  VALIDATION_LIMITS,
  formatDateTime,
  formatInteger,
  getStockStatus,
  type MovementType,
  type Product,
  type StockAdjustmentInput,
  type StockMovement,
} from '../types/inventory';
import { extractFriendlyErrorMessage } from '../services/firebase';
import { StockStatusLabel } from './StockStatusLabel';

interface StockViewProps {
  products: Product[];
  movements: StockMovement[];
  loading: boolean;
  onAdjustStock: (input: StockAdjustmentInput) => Promise<void>;
}

export const StockView: React.FC<StockViewProps> = ({
  products,
  movements,
  loading,
  onAdjustStock,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [type, setType] = useState<MovementType>('in');
  const [amountStr, setAmountStr] = useState('1');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [formSuccess, setFormSuccess] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [movementSearch, setMovementSearch] = useState('');
  const [movementFilter, setMovementFilter] = useState<'all' | MovementType>('all');

  useEffect(() => {
    if (products.length > 0 && !products.some((p) => p.id === selectedProductId)) {
      setSelectedProductId(products[0].id);
    }
  }, [products, selectedProductId]);

  const selectedProduct = useMemo(
    () => products.find((p) => p.id === selectedProductId) ?? null,
    [products, selectedProductId]
  );

  const lowStockProducts = useMemo(
    () =>
      products
        .filter((p) => getStockStatus(p) !== 'in-stock')
        .sort((a, b) => a.quantity - b.quantity),
    [products]
  );

  const filteredMovements = useMemo(() => {
    const q = movementSearch.trim().toLowerCase();
    return movements.filter((m) => {
      if (movementFilter !== 'all' && m.type !== movementFilter) {
        return false;
      }
      if (q) {
        return (
          m.productName.toLowerCase().includes(q) ||
          m.productSku.toLowerCase().includes(q) ||
          m.note.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [movements, movementSearch, movementFilter]);

  const parsedAmount = Number(amountStr);
  const isValidInt = Number.isInteger(parsedAmount) && parsedAmount >= 1;
  const projectedQuantity =
    selectedProduct && isValidInt
      ? type === 'in'
        ? selectedProduct.quantity + parsedAmount
        : selectedProduct.quantity - parsedAmount
      : selectedProduct?.quantity ?? 0;
  const wouldGoNegative =
    selectedProduct !== null && type === 'out' && isValidInt && projectedQuantity < 0;

  const handleQuickSelectProduct = (product: Product) => {
    setSelectedProductId(product.id);
    setType('in');
    setAmountStr(String(Math.max(1, product.lowStockThreshold - product.quantity + 5)));
    setNote('Low-stock replenishment');
    setFormError(null);
    setFormSuccess(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setFormSuccess(null);

    if (!selectedProduct) {
      setFormError('Select a product to adjust stock.');
      return;
    }
    if (!isValidInt) {
      setFormError('Enter a whole number quantity of at least 1.');
      return;
    }
    if (wouldGoNegative) {
      setFormError(
        `Stock cannot become negative. Available quantity for ${selectedProduct.sku} is ${selectedProduct.quantity}.`
      );
      return;
    }

    setIsSubmitting(true);
    try {
      await onAdjustStock({
        productId: selectedProduct.id,
        type,
        quantityChange: parsedAmount,
        note: note.trim(),
      });
      setFormSuccess(
        `Recorded ${type === 'in' ? '+' : '-'}${parsedAmount} units for ${selectedProduct.name}.`
      );
      setNote('');
      setAmountStr('1');
    } catch (err) {
      setFormError(extractFriendlyErrorMessage(err));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading stock control">
        <div className="h-56 bg-white border border-slate-200 rounded-xl animate-pulse" />
        <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Low-Stock Warnings Panel */}
      {lowStockProducts.length > 0 && (
        <section className="bg-amber-50/70 border border-amber-200 rounded-xl p-5">
          <div className="flex items-start gap-3 mb-4">
            <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h2 className="font-display text-sm font-semibold text-amber-950">
                Low-Stock & Depletion Warnings ({lowStockProducts.length})
              </h2>
              <p className="text-xs text-amber-800 mt-0.5">
                These SKUs are at or below their minimum stock alert thresholds. Select an item to prepare a restock movement.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {lowStockProducts.map((product) => {
              const status = getStockStatus(product);
              return (
                <div
                  key={product.id}
                  className="bg-white border border-amber-200/80 rounded-lg p-3.5 flex items-center justify-between gap-3"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-slate-900 truncate">{product.name}</p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      <span className="font-mono">{product.sku}</span>
                      <span aria-hidden="true"> · </span>
                      <span className="font-mono tabular-nums font-medium text-slate-800">
                        {product.quantity}
                      </span>{' '}
                      / {product.lowStockThreshold} min
                    </p>
                    <div className="mt-1.5">
                      <StockStatusLabel status={status} />
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleQuickSelectProduct(product)}
                    className="px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Restock
                  </button>
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Main Grid: Adjustment Form + Movement History */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        {/* Stock Adjustment Form */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Record Stock Movement
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Increase or decrease inventory with automatic non-negative validation.
          </p>

          {products.length === 0 ? (
            <p className="text-sm text-slate-500 py-6 text-center">
              Add at least one product before recording stock movements.
            </p>
          ) : (
            <form onSubmit={handleSubmit} noValidate className="space-y-4">
              <div>
                <label htmlFor="stock-product" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Product
                </label>
                <select
                  id="stock-product"
                  value={selectedProductId}
                  onChange={(e) => {
                    setSelectedProductId(e.target.value);
                    setFormError(null);
                    setFormSuccess(null);
                  }}
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.sku}) — {p.quantity} in stock
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <span className="block text-xs font-medium text-slate-700 mb-1.5">
                  Movement Type
                </span>
                <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => {
                      setType('in');
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      type === 'in'
                        ? 'bg-white text-indigo-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ArrowUpRight className="w-3.5 h-3.5" />
                    <span>Stock In (+)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setType('out');
                      setFormError(null);
                    }}
                    className={`flex items-center justify-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                      type === 'out'
                        ? 'bg-white text-rose-700 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <ArrowDownRight className="w-3.5 h-3.5" />
                    <span>Stock Out (-)</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="stock-amount" className="block text-xs font-medium text-slate-700 mb-1.5">
                    Quantity
                  </label>
                  <input
                    id="stock-amount"
                    type="number"
                    min="1"
                    step="1"
                    value={amountStr}
                    onChange={(e) => {
                      setAmountStr(e.target.value);
                      setFormError(null);
                      setFormSuccess(null);
                    }}
                    className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                  />
                </div>

                <div>
                  <span className="block text-xs font-medium text-slate-700 mb-1.5">
                    Balance Preview
                  </span>
                  <div className="h-[38px] px-3 bg-slate-50 border border-slate-200 rounded-lg flex items-center justify-between text-xs font-mono tabular-nums">
                    <span className="text-slate-500">{selectedProduct?.quantity ?? 0}</span>
                    <span className="text-slate-400">→</span>
                    <span
                      className={
                        wouldGoNegative
                          ? 'font-semibold text-rose-600'
                          : 'font-semibold text-slate-900'
                      }
                    >
                      {projectedQuantity}
                    </span>
                  </div>
                </div>
              </div>

              <div>
                <label htmlFor="stock-note" className="block text-xs font-medium text-slate-700 mb-1.5">
                  Reason / Reference Note
                </label>
                <input
                  id="stock-note"
                  type="text"
                  maxLength={VALIDATION_LIMITS.NOTE_MAX}
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g., PO-2026-114 or Sales Shipment"
                  className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              {(formError || wouldGoNegative) && (
                <div
                  role="alert"
                  className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800"
                >
                  <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    {formError ||
                      `Stock cannot become negative. Maximum removable quantity is ${selectedProduct?.quantity ?? 0}.`}
                  </span>
                </div>
              )}

              {formSuccess && (
                <div
                  role="status"
                  className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2 text-xs text-emerald-800"
                >
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{formSuccess}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={isSubmitting || wouldGoNegative || !isValidInt}
                className="w-full px-4 py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isSubmitting ? 'Recording Movement...' : 'Record Stock Movement'}
              </button>
            </form>
          )}
        </section>

        {/* Stock Movement Ledger */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Stock Movement History
              </h2>
              <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
                {formatInteger(filteredMovements.length)} recorded entries
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={movementSearch}
                  onChange={(e) => setMovementSearch(e.target.value)}
                  placeholder="Search SKU or note..."
                  aria-label="Search stock movements"
                  className="pl-8 pr-3 py-1.5 text-xs text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
                />
              </div>

              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(
                  [
                    { id: 'all', label: 'All' },
                    { id: 'in', label: 'Stock In' },
                    { id: 'out', label: 'Stock Out' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setMovementFilter(tab.id)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      movementFilter === tab.id
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {filteredMovements.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-sm font-medium text-slate-700">No stock movements found</p>
              <p className="text-xs text-slate-500 mt-1">
                Every stock addition or deduction is logged automatically with date and quantity.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                    <th className="py-3 px-6">Date & Time</th>
                    <th className="py-3 px-4">Product</th>
                    <th className="py-3 px-4">Direction</th>
                    <th className="py-3 px-4 text-right">Quantity</th>
                    <th className="py-3 px-4 text-right">Balance</th>
                    <th className="py-3 px-6">Note</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {filteredMovements.map((mov) => (
                    <tr key={mov.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 text-xs text-slate-500 tabular-nums whitespace-nowrap">
                        {formatDateTime(mov.createdAt)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{mov.productName}</div>
                        <div className="font-mono text-xs text-slate-500">{mov.productSku}</div>
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        {mov.type === 'in' ? (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700">
                            <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600" />
                            <span>Stock In</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-rose-700">
                            <ArrowDownRight className="w-3.5 h-3.5 text-rose-600" />
                            <span>Stock Out</span>
                          </span>
                        )}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono font-semibold tabular-nums whitespace-nowrap ${
                          mov.type === 'in' ? 'text-emerald-700' : 'text-rose-700'
                        }`}
                      >
                        {mov.type === 'in' ? `+${mov.quantityChange}` : `-${mov.quantityChange}`}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        {mov.previousQuantity} → <span className="font-semibold text-slate-900">{mov.newQuantity}</span>
                      </td>
                      <td className="py-3 px-6 text-xs text-slate-600 max-w-xs truncate">
                        {mov.note}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
