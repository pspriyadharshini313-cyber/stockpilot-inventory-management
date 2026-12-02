import React, { useMemo, useState } from 'react';
import { AlertCircle, Download, SlidersHorizontal } from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCurrency,
  formatInteger,
  getStockStatus,
  type Product,
} from '../types/inventory';
import {
  calculateCategorySummaries,
  calculateDashboardMetrics,
  exportLowStockReportCsv,
} from '../services/inventoryService';
import { StockStatusLabel } from './StockStatusLabel';

interface AnalyticsViewProps {
  products: Product[];
  loading: boolean;
  onOpenAdjustStock: (product: Product) => void;
}

const STOCK_LEVEL_COLORS = {
  inStock: '#16A34A',
  lowStock: '#D97706',
  outOfStock: '#DC2626',
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  products,
  loading,
  onOpenAdjustStock,
}) => {
  const [isExporting, setIsExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const metrics = useMemo(() => calculateDashboardMetrics(products), [products]);
  const categorySummaries = useMemo(
    () => calculateCategorySummaries(products),
    [products]
  );

  const distributionData = useMemo(
    () => [
      { name: 'In Stock', value: metrics.inStockCount, color: STOCK_LEVEL_COLORS.inStock },
      { name: 'Low Stock', value: metrics.lowStockCount, color: STOCK_LEVEL_COLORS.lowStock },
      { name: 'Out of Stock', value: metrics.outOfStockCount, color: STOCK_LEVEL_COLORS.outOfStock },
    ],
    [metrics]
  );

  const lowStockReport = useMemo(
    () =>
      products
        .filter((p) => getStockStatus(p) !== 'in-stock')
        .sort((a, b) => a.quantity - b.quantity),
    [products]
  );

  const healthyRate =
    metrics.totalProducts > 0
      ? Math.round((metrics.inStockCount / metrics.totalProducts) * 100)
      : 0;

  const avgUnitValue =
    metrics.totalUnits > 0 ? metrics.totalInventoryValue / metrics.totalUnits : 0;

  const handleExportCsv = async () => {
    setExportError(null);
    setIsExporting(true);
    try {
      await exportLowStockReportCsv(lowStockReport);
    } catch (err) {
      setExportError(err instanceof Error ? err.message : 'Failed to export CSV report.');
    } finally {
      setIsExporting(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading analytics">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div key={idx} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  if (products.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-14 text-center">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Analytics unavailable for an empty catalog
        </h2>
        <p className="text-sm text-slate-500 mt-1">
          Add products to generate category breakdowns, valuation charts, and low-stock reports.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Analytics Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Inventory Valuation</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(metrics.totalInventoryValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            Across {formatInteger(metrics.totalProducts)} SKUs
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Average Unit Value</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(avgUnitValue)}
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {formatInteger(metrics.totalUnits)} total units on hand
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Active Categories</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {categorySummaries.length}
          </p>
          <p className="mt-1 text-xs text-slate-500">Populated catalog segments</p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <p className="text-xs font-medium text-slate-500">Healthy Stock Rate</p>
          <p className="mt-2 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {healthyRate}%
          </p>
          <p className="mt-1 text-xs text-slate-500 tabular-nums">
            {metrics.inStockCount} of {metrics.totalProducts} SKUs nominal
          </p>
        </div>
      </div>

      {/* Charts Grid: Products by Category & Inventory Value */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Products by Category */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Products by Category
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Total SKUs and unit counts grouped by product category
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categorySummaries}
                margin={{ top: 8, right: 12, left: 0, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                <XAxis
                  dataKey="category"
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  allowDecimals={false}
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={40}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                  }}
                />
                <Bar
                  dataKey="totalUnits"
                  name="Total Units"
                  fill="#4F46E5"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
                <Bar
                  dataKey="productCount"
                  name="Product SKUs"
                  fill="#0F172A"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={36}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>

        {/* Inventory Value by Category */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Inventory Value by Category
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-5">
            Capital allocation across your active product categories
          </p>

          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={categorySummaries}
                layout="vertical"
                margin={{ top: 4, right: 16, left: 16, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" horizontal={false} />
                <XAxis
                  type="number"
                  tickFormatter={(val: number) =>
                    val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${val}`
                  }
                  tick={{ fill: '#64748B', fontSize: 12 }}
                  axisLine={{ stroke: '#E2E8F0' }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="category"
                  tick={{ fill: '#334155', fontSize: 12 }}
                  axisLine={false}
                  tickLine={false}
                  width={108}
                />
                <Tooltip
                  cursor={{ fill: '#F8FAFC' }}
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                  }}
                  formatter={(value: unknown) => [formatCurrency(Number(value ?? 0)), 'Value']}
                />
                <Bar
                  dataKey="totalValue"
                  name="Inventory Value"
                  fill="#4F46E5"
                  radius={[0, 6, 6, 0]}
                  barSize={22}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </section>
      </div>

      {/* Stock Level Distribution + Category Valuation Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Stock Level Distribution
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Share of catalog by stock availability status
          </p>

          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={distributionData.filter((d) => d.value > 0)}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={54}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {distributionData
                    .filter((d) => d.value > 0)
                    .map((entry) => (
                      <Cell key={entry.name} fill={entry.color} />
                    ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#FFFFFF',
                    borderColor: '#E2E8F0',
                    borderRadius: '0.5rem',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="mt-2 space-y-2 border-t border-slate-100 pt-4">
            {distributionData.map((row) => {
              const pct =
                metrics.totalProducts > 0
                  ? Math.round((row.value / metrics.totalProducts) * 100)
                  : 0;
              return (
                <div key={row.name} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2 text-slate-700">
                    <span
                      className="w-2.5 h-2.5 rounded-xs shrink-0"
                      style={{ backgroundColor: row.color }}
                    />
                    <span>{row.name}</span>
                  </div>
                  <div className="font-mono tabular-nums text-slate-900 font-medium">
                    {row.value}{' '}
                    <span className="text-slate-400 font-normal">({pct}%)</span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Category Table */}
        <section className="lg:col-span-2 bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Category Valuation Breakdown
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Detailed SKU volume, unit count, and value share per category
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Category</th>
                  <th className="py-3 px-4 text-right">SKUs</th>
                  <th className="py-3 px-4 text-right">Units</th>
                  <th className="py-3 px-4 text-right">Alerts</th>
                  <th className="py-3 px-6 text-right">Total Value</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {categorySummaries.map((cat) => {
                  const share =
                    metrics.totalInventoryValue > 0
                      ? Math.round((cat.totalValue / metrics.totalInventoryValue) * 100)
                      : 0;
                  return (
                    <tr key={cat.category} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6 font-medium text-slate-900">{cat.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatInteger(cat.productCount)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatInteger(cat.totalUnits)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums">
                        <span className={cat.lowStockCount > 0 ? 'text-amber-700 font-medium' : 'text-slate-400'}>
                          {cat.lowStockCount}
                        </span>
                      </td>
                      <td className="py-3 px-6 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatCurrency(cat.totalValue)}
                        <span className="text-xs text-slate-400 font-normal"> ({share}%)</span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Low-Stock Report */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Low-Stock Report
            </h2>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              {lowStockReport.length} products requiring replenishment
            </p>
          </div>

          {lowStockReport.length > 0 && (
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isExporting ? 'Exporting...' : 'Export CSV'}</span>
            </button>
          )}
        </div>

        {exportError && (
          <div className="mx-6 mt-4 p-3 rounded-lg bg-rose-50 border border-rose-200 flex items-center gap-2 text-xs text-rose-800">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
            <span>{exportError}</span>
          </div>
        )}

        {lowStockReport.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Zero low-stock exceptions to report
            </p>
            <p className="text-xs text-slate-500 mt-1">
              All active inventory items are currently stocked above their alert thresholds.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Current Qty</th>
                  <th className="py-3 px-4 text-right">Threshold</th>
                  <th className="py-3 px-4 text-right">Shortfall</th>
                  <th className="py-3 px-4 text-right">Est. Restock Cost</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {lowStockReport.map((product) => {
                  const status = getStockStatus(product);
                  const deficit = Math.max(0, product.lowStockThreshold - product.quantity);
                  const restockCost = deficit * product.price;
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="font-mono text-xs text-slate-500">{product.sku}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{product.category}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatInteger(product.quantity)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-600">
                        {formatInteger(product.lowStockThreshold)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-rose-700">
                        {deficit > 0 ? `${deficit} units` : 'At limit'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                        {formatCurrency(restockCost)}
                      </td>
                      <td className="py-3 px-4">
                        <StockStatusLabel status={status} />
                      </td>
                      <td className="py-3 px-6 text-right">
                        <button
                          type="button"
                          onClick={() => onOpenAdjustStock(product)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-indigo-700 bg-indigo-50 hover:bg-indigo-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          <SlidersHorizontal className="w-3.5 h-3.5" />
                          <span>Restock</span>
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
};
