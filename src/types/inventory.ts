export const PRODUCT_CATEGORIES = [
  'Electronics',
  'Office Supplies',
  'Furniture',
  'Accessories',
  'Networking',
  'Packaging',
] as const;

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export type StockStatus = 'in-stock' | 'low-stock' | 'out-of-stock';

export type NavSection = 'dashboard' | 'products' | 'stock' | 'analytics';

export type MovementType = 'in' | 'out';

export interface Product {
  id: string;
  ownerId: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  createdAt: Date | null;
  updatedAt: Date | null;
}

export interface ProductInput {
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  quantity: number;
  lowStockThreshold: number;
}

export interface StockMovement {
  id: string;
  ownerId: string;
  productId: string;
  productName: string;
  productSku: string;
  type: MovementType;
  quantityChange: number;
  previousQuantity: number;
  newQuantity: number;
  note: string;
  createdAt: Date | null;
}

export interface StockAdjustmentInput {
  productId: string;
  type: MovementType;
  quantityChange: number;
  note: string;
}

export interface DashboardMetrics {
  totalProducts: number;
  totalUnits: number;
  totalInventoryValue: number;
  lowStockCount: number;
  outOfStockCount: number;
  inStockCount: number;
}

export interface CategorySummary {
  category: ProductCategory;
  productCount: number;
  totalUnits: number;
  totalValue: number;
  lowStockCount: number;
}

// Validation constants synchronized verbatim with firebase-blueprint.json & firestore.rules
export const VALIDATION_LIMITS = {
  NAME_MIN: 1,
  NAME_MAX: 120,
  SKU_MIN: 2,
  SKU_MAX: 40,
  SKU_PATTERN: /^[A-Z0-9\-_]+$/,
  PRICE_MIN: 0,
  PRICE_MAX: 10000000,
  QUANTITY_MIN: 0,
  QUANTITY_MAX: 1000000,
  THRESHOLD_MIN: 0,
  THRESHOLD_MAX: 100000,
  MOVEMENT_MIN: 1,
  NOTE_MAX: 240,
} as const;

export function getStockStatus(product: Pick<Product, 'quantity' | 'lowStockThreshold'>): StockStatus {
  if (product.quantity <= 0) {
    return 'out-of-stock';
  }
  if (product.quantity <= product.lowStockThreshold) {
    return 'low-stock';
  }
  return 'in-stock';
}

export function getStockStatusLabel(status: StockStatus): string {
  switch (status) {
    case 'in-stock':
      return 'In Stock';
    case 'low-stock':
      return 'Low Stock';
    case 'out-of-stock':
      return 'Out of Stock';
  }
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount);
}

export function formatInteger(value: number): string {
  return new Intl.NumberFormat('en-US', {
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTime(date: Date | null): string {
  if (!date) return 'Pending...';
  return new Intl.DateTimeFormat('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
}
