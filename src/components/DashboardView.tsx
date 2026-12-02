import React from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  DollarSign,
  Package,
  PackageX,
  Plus,
  SlidersHorizontal,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  formatCurrency,
  formatDateTime,
  formatInteger,
  getStockStatus,
  type NavSection,
  type Product,
  type StockMovement,
} from '../types/inventory';
import {
  calculateCategorySummaries,
  calculateDashboardMetrics,
} from '../services/inventoryService';
import { StockStatusLabel } from './StockStatusLabel';

interface DashboardViewProps {
  products: Product[];
  movements: StockMovement[];
  loading: boolean;
  onNavigate: (section: NavSection, statusFilter?: 'all' | 'low-stock' | 'out-of-stock') => void;
  onOpenAddProduct: () => void;
  onOpenAdjustStock: (product: Product) => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  products,
  movements,
  loading,
  onNavigate,
  onOpenAddProduct,
  onOpenAdjustStock,
}) => {
  const metrics = calculateDashboardMetrics(products);
  const categorySummaries = calculateCategorySummaries(products);
  const recentMovements = movements.slice(0, 6);
  const attentionProducts = products
    .filter((p) => getStockStatus(p) !== 'in-stock')
    .sort((a, b) => a.quantity - b.quantity)
    .slice(0, 6);

  if (loading) {
    return (
      <div className="space-y-6" aria-label="Loading dashboard">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 bg-white border border-slate-200 rounded-xl p-5 animate-pulse"
            >
              <div className="h-3 w-24 bg-slate-200 rounded mb-4" />
              <div className="h-7 w-28 bg-slate-200 rounded" />
            </div>
          ))}
        </div>
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
          <div className="xl:col-span-2 h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
          <div className="h-80 bg-white border border-slate-200 rounded-xl animate-pulse" />
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* KPI Metrics Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('products', 'all')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-indigo-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Total Products</span>
            <Package className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatInteger(metrics.totalProducts)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            {formatInteger(metrics.totalUnits)} total units in catalog
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('analytics')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-indigo-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Total Inventory Value</span>
            <DollarSign className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatCurrency(metrics.totalInventoryValue)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
            Across {categorySummaries.length} active categories
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products', 'low-stock')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-amber-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Low-Stock Products</span>
            <AlertTriangle className="w-4 h-4 text-amber-600" />
          </div>
          <div className="font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {formatInteger(metrics.lowStockCount)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {metrics.lowStockCount > 0 ? 'At or below threshold' : 'All stocked above threshold'}
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('products', 'out-of-stock')}
          className="text-left bg-white border border-slate-200 rounded-xl p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] hover:border-rose-300 transition-colors cursor-pointer"
        >
          <div className="flex items-center justify-between text-slate-500 mb-3">
            <span className="text-xs font-medium">Out-of-Stock Products</span>
            <PackageX className="w-4 h-4 text-rose-600" />
          </div>
          <div className="font-mono text-2xl font-semibold text-rose-700 tabular-nums">
            {formatInteger(metrics.outOfStockCount)}
          </div>
          <p className="mt-1.5 text-xs text-slate-500">
            {metrics.outOfStockCount > 0 ? 'Immediate restock required' : 'Zero depleted SKUs'}
          </p>
        </button>
      </div>

      {/* Main Chart + Recent Stock Activity */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Inventory Overview Chart */}
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-6">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Inventory Overview by Category
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Total valuation and stock volume across active categories
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('analytics')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Full Analytics
            </button>
          </div>

          {categorySummaries.length === 0 ? (
            <div className="flex-1 min-h-[260px] flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm font-medium text-slate-700">No inventory data to chart yet</p>
              <p className="text-xs text-slate-500 mt-1 mb-4 max-w-xs">
                Add your first product to visualize category distribution and inventory valuation.
              </p>
              <button
                type="button"
                onClick={onOpenAddProduct}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add Product</span>
              </button>
            </div>
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={categorySummaries}
                  margin={{ top: 8, right: 12, left: 4, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="category"
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    tickFormatter={(val: number) =>
                      val >= 1000 ? `$${(val / 1000).toFixed(1)}k` : `$${val}`
                    }
                    tick={{ fill: '#64748B', fontSize: 12 }}
                    axisLine={false}
                    tickLine={false}
                    width={58}
                  />
                  <Tooltip
                    cursor={{ fill: '#F8FAFC' }}
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      borderColor: '#E2E8F0',
                      borderRadius: '0.5rem',
                      fontSize: '12px',
                      boxShadow: '0 4px 6px -1px rgba(15, 23, 42, 0.08)',
                    }}
                    formatter={(value: unknown, name: unknown) => {
                      const num = Number(value ?? 0);
                      if (name === 'totalValue') {
                        return [formatCurrency(num), 'Inventory Value'];
                      }
                      return [formatInteger(num), 'Units'];
                    }}
                  />
                  <Bar
                    dataKey="totalValue"
                    name="totalValue"
                    fill="#4F46E5"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={48}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* Recent Stock Activity */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 shadow-[0_1px_2px_rgba(15,23,42,0.04)] flex flex-col">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Recent Stock Activity
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">Latest recorded movements</p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('stock')}
              className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              View Ledger
            </button>
          </div>

          {recentMovements.length === 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center text-center py-8">
              <p className="text-sm font-medium text-slate-700">No stock movements recorded</p>
              <p className="text-xs text-slate-500 mt-1 max-w-xs">
                Stock additions and deductions will appear here automatically with timestamps.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {recentMovements.map((mov) => (
                <li key={mov.id} className="py-3 first:pt-0 last:pb-0 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {mov.type === 'in' ? (
                        <ArrowUpRight className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      ) : (
                        <ArrowDownRight className="w-3.5 h-3.5 text-rose-600 shrink-0" />
                      )}
                      <p className="text-sm font-medium text-slate-900 truncate">
                        {mov.productName}
                      </p>
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5 truncate">
                      <span className="font-mono">{mov.productSku}</span>
                      <span aria-hidden="true"> · </span>
                      <span>{mov.note}</span>
                    </p>
                    <p className="text-[11px] text-slate-400 mt-0.5 tabular-nums">
                      {formatDateTime(mov.createdAt)}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <span
                      className={`font-mono text-sm font-semibold tabular-nums ${
                        mov.type === 'in' ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {mov.type === 'in' ? `+${mov.quantityChange}` : `-${mov.quantityChange}`}
                    </span>
                    <p className="font-mono text-[11px] text-slate-400 tabular-nums mt-0.5">
                      Bal: {mov.newQuantity}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Attention Needed Table (Low Stock & Out of Stock) */}
      <section className="bg-white border border-slate-200 rounded-xl shadow-[0_1px_2px_rgba(15,23,42,0.04)] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900">
              Restock Attention List
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Products currently below threshold or out of stock
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('stock')}
            className="text-xs font-medium text-indigo-600 hover:text-indigo-700 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Manage Stock
          </button>
        </div>

        {attentionProducts.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              All products are stocked above their alert thresholds
            </p>
            <p className="text-xs text-slate-500 mt-1">
              Low-stock and out-of-stock SKUs will surface here automatically.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="py-3 px-6">Product</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4 text-right">Current Qty</th>
                  <th className="py-3 px-4 text-right">Threshold</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-6 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-sm">
                {attentionProducts.map((product) => {
                  const status = getStockStatus(product);
                  return (
                    <tr key={product.id} className="hover:bg-slate-50/70 transition-colors">
                      <td className="py-3 px-6">
                        <div className="font-medium text-slate-900">{product.name}</div>
                        <div className="font-mono text-xs text-slate-500">{product.sku}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{product.category}</td>
                      <td className="py-3 px-4 text-right font-mono font-medium text-slate-900 tabular-nums">
                        {formatInteger(product.quantity)}
                      </td>
                      <td className="py-3 px-4 text-right font-mono text-slate-500 tabular-nums">
                        {formatInteger(product.lowStockThreshold)}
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
