import React, { useState } from 'react';
import { AlertCircle, X } from 'lucide-react';
import {
  PRODUCT_CATEGORIES,
  VALIDATION_LIMITS,
  type Product,
  type ProductCategory,
  type ProductInput,
} from '../types/inventory';
import {
  validateProductInput,
  type ProductFieldErrors,
} from '../services/inventoryService';
import { extractFriendlyErrorMessage } from '../services/firebase';

interface ProductFormModalProps {
  mode: 'create' | 'edit';
  initialProduct?: Product | null;
  existingProducts: Product[];
  onClose: () => void;
  onSubmit: (input: ProductInput) => Promise<void>;
}

export const ProductFormModal: React.FC<ProductFormModalProps> = ({
  mode,
  initialProduct,
  existingProducts,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState(initialProduct?.name ?? '');
  const [sku, setSku] = useState(initialProduct?.sku ?? '');
  const [category, setCategory] = useState<ProductCategory>(
    initialProduct?.category ?? 'Electronics'
  );
  const [priceStr, setPriceStr] = useState(
    initialProduct ? String(initialProduct.price) : ''
  );
  const [quantityStr, setQuantityStr] = useState(
    initialProduct ? String(initialProduct.quantity) : '0'
  );
  const [thresholdStr, setThresholdStr] = useState(
    initialProduct ? String(initialProduct.lowStockThreshold) : '10'
  );
  const [fieldErrors, setFieldErrors] = useState<ProductFieldErrors>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    const parsedPrice = priceStr.trim() === '' ? NaN : Number(priceStr);
    const parsedQty = quantityStr.trim() === '' ? NaN : Number(quantityStr);
    const parsedThreshold = thresholdStr.trim() === '' ? NaN : Number(thresholdStr);

    const candidate: ProductInput = {
      name: name.trim(),
      sku: sku.trim().toUpperCase(),
      category,
      price: Number.isFinite(parsedPrice) ? Number(parsedPrice.toFixed(2)) : NaN,
      quantity: Number.isFinite(parsedQty) && Number.isInteger(parsedQty) ? parsedQty : NaN,
      lowStockThreshold:
        Number.isFinite(parsedThreshold) && Number.isInteger(parsedThreshold)
          ? parsedThreshold
          : NaN,
    };

    const errors = validateProductInput(
      candidate,
      existingProducts,
      mode === 'edit' ? initialProduct?.id : undefined
    );

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);
    try {
      await onSubmit(candidate);
      onClose();
    } catch (err) {
      setSubmitError(extractFriendlyErrorMessage(err));
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="product-modal-title"
        className="w-full max-w-lg bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h2 id="product-modal-title" className="font-display text-base font-semibold text-slate-900">
            {mode === 'create' ? 'Add New Product' : 'Edit Product'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="p-1 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {submitError && (
            <div
              role="alert"
              className="p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-start gap-2 text-xs text-rose-800"
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <span>{submitError}</span>
            </div>
          )}

          <div>
            <label htmlFor="prod-name" className="block text-xs font-medium text-slate-700 mb-1.5">
              Product Name
            </label>
            <input
              id="prod-name"
              type="text"
              value={name}
              maxLength={VALIDATION_LIMITS.NAME_MAX}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., ProBook 14 Workstation Dock"
              className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
            />
            {fieldErrors.name && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.name}</p>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700 mb-1.5">
                SKU Code
              </label>
              <input
                id="prod-sku"
                type="text"
                value={sku}
                maxLength={VALIDATION_LIMITS.SKU_MAX}
                onChange={(e) => setSku(e.target.value.toUpperCase())}
                placeholder="e.g., SP-ELC-101"
                className="w-full px-3.5 py-2 text-sm font-mono text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
              {fieldErrors.sku && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.sku}</p>
              )}
            </div>

            <div>
              <label htmlFor="prod-category" className="block text-xs font-medium text-slate-700 mb-1.5">
                Category
              </label>
              <select
                id="prod-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory)}
                className="w-full px-3.5 py-2 text-sm text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              >
                {PRODUCT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
              {fieldErrors.category && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.category}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label htmlFor="prod-price" className="block text-xs font-medium text-slate-700 mb-1.5">
                Unit Price ($)
              </label>
              <input
                id="prod-price"
                type="number"
                min="0"
                step="0.01"
                value={priceStr}
                onChange={(e) => setPriceStr(e.target.value)}
                placeholder="0.00"
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
              {fieldErrors.price && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.price}</p>
              )}
            </div>

            <div>
              <label htmlFor="prod-qty" className="block text-xs font-medium text-slate-700 mb-1.5">
                Quantity
              </label>
              <input
                id="prod-qty"
                type="number"
                min="0"
                step="1"
                value={quantityStr}
                onChange={(e) => setQuantityStr(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
              {fieldErrors.quantity && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.quantity}</p>
              )}
            </div>

            <div>
              <label htmlFor="prod-threshold" className="block text-xs font-medium text-slate-700 mb-1.5">
                Low-Stock Alert
              </label>
              <input
                id="prod-threshold"
                type="number"
                min="0"
                step="1"
                value={thresholdStr}
                onChange={(e) => setThresholdStr(e.target.value)}
                className="w-full px-3.5 py-2 text-sm font-mono tabular-nums text-slate-900 bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-600"
              />
              {fieldErrors.lowStockThreshold && (
                <p className="mt-1 text-xs text-rose-600">{fieldErrors.lowStockThreshold}</p>
              )}
            </div>
          </div>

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
              disabled={isSubmitting}
              className="px-4 py-2 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isSubmitting
                ? 'Saving...'
                : mode === 'create'
                ? 'Save Product'
                : 'Update Product'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
