import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  runTransaction,
  serverTimestamp,
  Timestamp,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  PRODUCT_CATEGORIES,
  VALIDATION_LIMITS,
  getStockStatus,
  type CategorySummary,
  type DashboardMetrics,
  type Product,
  type ProductCategory,
  type ProductInput,
  type StockAdjustmentInput,
  type StockMovement,
} from '../types/inventory';
import { db, handleFirestoreError, OperationType } from './firebase';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export type ProductFieldErrors = Partial<Record<keyof ProductInput, string>>;

interface DemoSeedItem {
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  quantity: number;
  lowStockThreshold: number;
  note: string;
}

const DEMO_PRODUCTS: DemoSeedItem[] = [
  {
    name: 'ProBook 14 Workstation Dock',
    sku: 'SP-ELC-101',
    category: 'Electronics',
    price: 249.0,
    quantity: 34,
    lowStockThreshold: 10,
    note: 'Initial warehouse receiving batch',
  },
  {
    name: '4K UltraSharp 27" Monitor',
    sku: 'SP-ELC-204',
    category: 'Electronics',
    price: 429.0,
    quantity: 6,
    lowStockThreshold: 8,
    note: 'Initial stock allocation',
  },
  {
    name: 'Managed 24-Port Gigabit Switch',
    sku: 'SP-NET-310',
    category: 'Networking',
    price: 315.0,
    quantity: 18,
    lowStockThreshold: 6,
    note: 'Network hardware intake',
  },
  {
    name: 'Cat6A Shielded Patch Cable (50-Pack)',
    sku: 'SP-NET-355',
    category: 'Networking',
    price: 89.5,
    quantity: 0,
    lowStockThreshold: 12,
    note: 'Out of stock pending supplier PO',
  },
  {
    name: 'Ergonomic Mesh Task Chair',
    sku: 'SP-FRN-402',
    category: 'Furniture',
    price: 389.0,
    quantity: 14,
    lowStockThreshold: 5,
    note: 'Floor fulfillment inventory',
  },
  {
    name: 'Mechanical Wireless Keyboard',
    sku: 'SP-ACC-518',
    category: 'Accessories',
    price: 129.0,
    quantity: 4,
    lowStockThreshold: 10,
    note: 'Low stock alert threshold active',
  },
  {
    name: 'Thermal Shipping Labels (2000 Roll)',
    sku: 'SP-PKG-601',
    category: 'Packaging',
    price: 34.0,
    quantity: 62,
    lowStockThreshold: 15,
    note: 'Fulfillment center restock',
  },
  {
    name: 'Archival Ring Binder Set (12-Pack)',
    sku: 'SP-OFC-712',
    category: 'Office Supplies',
    price: 46.0,
    quantity: 3,
    lowStockThreshold: 8,
    note: 'Department supply reserve',
  },
];

function toDate(value: unknown): Date | null {
  if (value instanceof Timestamp) {
    return value.toDate();
  }
  if (value instanceof Date) {
    return value;
  }
  return null;
}

export function validateProductInput(
  input: ProductInput,
  existingProducts: Product[],
  editingProductId?: string
): ProductFieldErrors {
  const errors: ProductFieldErrors = {};
  const trimmedName = input.name.trim();
  const normalizedSku = input.sku.trim().toUpperCase();

  if (
    trimmedName.length < VALIDATION_LIMITS.NAME_MIN ||
    trimmedName.length > VALIDATION_LIMITS.NAME_MAX
  ) {
    errors.name = `Product name must be between ${VALIDATION_LIMITS.NAME_MIN} and ${VALIDATION_LIMITS.NAME_MAX} characters.`;
  }

  if (
    normalizedSku.length < VALIDATION_LIMITS.SKU_MIN ||
    normalizedSku.length > VALIDATION_LIMITS.SKU_MAX
  ) {
    errors.sku = `SKU must be between ${VALIDATION_LIMITS.SKU_MIN} and ${VALIDATION_LIMITS.SKU_MAX} characters.`;
  } else if (!VALIDATION_LIMITS.SKU_PATTERN.test(normalizedSku)) {
    errors.sku = 'SKU may only contain uppercase letters, numbers, hyphens (-), and underscores (_).';
  } else {
    const duplicate = existingProducts.find(
      (p) => p.sku.toUpperCase() === normalizedSku && p.id !== editingProductId
    );
    if (duplicate) {
      errors.sku = `SKU "${normalizedSku}" is already assigned to "${duplicate.name}".`;
    }
  }

  if (!PRODUCT_CATEGORIES.includes(input.category)) {
    errors.category = 'Please select a valid category.';
  }

  if (!Number.isFinite(input.price) || input.price < VALIDATION_LIMITS.PRICE_MIN || input.price > VALIDATION_LIMITS.PRICE_MAX) {
    errors.price = `Price must be between $0 and $${VALIDATION_LIMITS.PRICE_MAX.toLocaleString()}.`;
  }

  if (
    !Number.isInteger(input.quantity) ||
    input.quantity < VALIDATION_LIMITS.QUANTITY_MIN ||
    input.quantity > VALIDATION_LIMITS.QUANTITY_MAX
  ) {
    errors.quantity = `Quantity must be a whole number between 0 and ${VALIDATION_LIMITS.QUANTITY_MAX.toLocaleString()}.`;
  }

  if (
    !Number.isInteger(input.lowStockThreshold) ||
    input.lowStockThreshold < VALIDATION_LIMITS.THRESHOLD_MIN ||
    input.lowStockThreshold > VALIDATION_LIMITS.THRESHOLD_MAX
  ) {
    errors.lowStockThreshold = `Low-stock threshold must be a whole number between 0 and ${VALIDATION_LIMITS.THRESHOLD_MAX.toLocaleString()}.`;
  }

  return errors;
}

export async function ensureDemoWorkspace(userId: string): Promise<void> {
  const userDocPath = `users/${userId}`;
  const userRef = doc(db, 'users', userId);

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userDocPath);
  }

  if (userSnap.exists()) {
    return;
  }

  try {
    const batch = writeBatch(db);
    batch.set(userRef, {
      uid: userId,
      seededDemo: true,
      createdAt: serverTimestamp(),
    });

    for (const item of DEMO_PRODUCTS) {
      const productRef = doc(collection(db, 'products'));
      batch.set(productRef, {
        ownerId: userId,
        name: item.name,
        sku: item.sku,
        category: item.category,
        price: Number(item.price.toFixed(2)),
        quantity: item.quantity,
        lowStockThreshold: item.lowStockThreshold,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (item.quantity > 0) {
        const movementRef = doc(collection(db, 'stockMovements'));
        batch.set(movementRef, {
          ownerId: userId,
          productId: productRef.id,
          productName: item.name,
          productSku: item.sku,
          type: 'in',
          quantityChange: item.quantity,
          previousQuantity: 0,
          newQuantity: item.quantity,
          note: item.note,
          createdAt: serverTimestamp(),
        });
      }
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userDocPath);
  }
}

export async function loadSampleProducts(
  userId: string,
  existingProducts: Product[]
): Promise<number> {
  const existingSkus = new Set(existingProducts.map((p) => p.sku.toUpperCase()));
  const itemsToSeed = DEMO_PRODUCTS.filter((item) => !existingSkus.has(item.sku.toUpperCase()));

  if (itemsToSeed.length === 0) {
    return 0;
  }

  try {
    const batch = writeBatch(db);
    for (const item of itemsToSeed) {
      const productRef = doc(collection(db, 'products'));
      batch.set(productRef, {
        ownerId: userId,
        name: item.name,
        sku: item.sku,
        category: item.category,
        price: Number(item.price.toFixed(2)),
        quantity: item.quantity,
        lowStockThreshold: item.lowStockThreshold,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      if (item.quantity > 0) {
        const movementRef = doc(collection(db, 'stockMovements'));
        batch.set(movementRef, {
          ownerId: userId,
          productId: productRef.id,
          productName: item.name,
          productSku: item.sku,
          type: 'in',
          quantityChange: item.quantity,
          previousQuantity: 0,
          newQuantity: item.quantity,
          note: item.note,
          createdAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
    return itemsToSeed.length;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'products');
  }
}

export function subscribeToProducts(
  userId: string,
  onData: (products: Product[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'products';
  const q = query(collection(db, path), where('ownerId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: Product[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          name: String(data.name ?? ''),
          sku: String(data.sku ?? ''),
          category: (PRODUCT_CATEGORIES.includes(data.category as ProductCategory)
            ? data.category
            : 'Electronics') as ProductCategory,
          price: Number(data.price ?? 0),
          quantity: Number(data.quantity ?? 0),
          lowStockThreshold: Number(data.lowStockThreshold ?? 0),
          createdAt: toDate(data.createdAt),
          updatedAt: toDate(data.updatedAt),
        };
      });

      items.sort((a, b) => {
        const aTime = a.updatedAt?.getTime() ?? Date.now();
        const bTime = b.updatedAt?.getTime() ?? Date.now();
        return bTime - aTime;
      });

      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export function subscribeToStockMovements(
  userId: string,
  onData: (movements: StockMovement[]) => void,
  onError: (error: Error) => void
): Unsubscribe {
  const path = 'stockMovements';
  const q = query(collection(db, path), where('ownerId', '==', userId));

  return onSnapshot(
    q,
    (snapshot) => {
      const items: StockMovement[] = snapshot.docs.map((d) => {
        const data = d.data();
        return {
          id: d.id,
          ownerId: String(data.ownerId ?? ''),
          productId: String(data.productId ?? ''),
          productName: String(data.productName ?? ''),
          productSku: String(data.productSku ?? ''),
          type: data.type === 'out' ? 'out' : 'in',
          quantityChange: Number(data.quantityChange ?? 0),
          previousQuantity: Number(data.previousQuantity ?? 0),
          newQuantity: Number(data.newQuantity ?? 0),
          note: String(data.note ?? ''),
          createdAt: toDate(data.createdAt),
        };
      });

      items.sort((a, b) => {
        const aTime = a.createdAt?.getTime() ?? Date.now();
        const bTime = b.createdAt?.getTime() ?? Date.now();
        return bTime - aTime;
      });

      onData(items);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    }
  );
}

export async function createProduct(
  userId: string,
  input: ProductInput,
  existingProducts: Product[]
): Promise<string> {
  const normalizedInput: ProductInput = {
    name: input.name.trim(),
    sku: input.sku.trim().toUpperCase(),
    category: input.category,
    price: Number(Number(input.price).toFixed(2)),
    quantity: Math.trunc(input.quantity),
    lowStockThreshold: Math.trunc(input.lowStockThreshold),
  };

  const errors = validateProductInput(normalizedInput, existingProducts);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new ValidationError(firstError);
  }

  const productRef = doc(collection(db, 'products'));
  const path = `products/${productRef.id}`;

  try {
    const batch = writeBatch(db);
    batch.set(productRef, {
      ownerId: userId,
      name: normalizedInput.name,
      sku: normalizedInput.sku,
      category: normalizedInput.category,
      price: normalizedInput.price,
      quantity: normalizedInput.quantity,
      lowStockThreshold: normalizedInput.lowStockThreshold,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    if (normalizedInput.quantity > 0) {
      const movementRef = doc(collection(db, 'stockMovements'));
      batch.set(movementRef, {
        ownerId: userId,
        productId: productRef.id,
        productName: normalizedInput.name,
        productSku: normalizedInput.sku,
        type: 'in',
        quantityChange: normalizedInput.quantity,
        previousQuantity: 0,
        newQuantity: normalizedInput.quantity,
        note: 'Initial product creation',
        createdAt: serverTimestamp(),
      });
    }

    await batch.commit();
    return productRef.id;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function updateProduct(
  userId: string,
  productId: string,
  input: ProductInput,
  existingProducts: Product[]
): Promise<void> {
  const normalizedInput: ProductInput = {
    name: input.name.trim(),
    sku: input.sku.trim().toUpperCase(),
    category: input.category,
    price: Number(Number(input.price).toFixed(2)),
    quantity: Math.trunc(input.quantity),
    lowStockThreshold: Math.trunc(input.lowStockThreshold),
  };

  const errors = validateProductInput(normalizedInput, existingProducts, productId);
  const firstError = Object.values(errors)[0];
  if (firstError) {
    throw new ValidationError(firstError);
  }

  const productRef = doc(db, 'products', productId);
  const path = `products/${productId}`;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new ValidationError('Product no longer exists.');
      }

      const prevQuantity = Number(snap.data().quantity ?? 0);
      const nextQuantity = normalizedInput.quantity;
      const diff = nextQuantity - prevQuantity;

      tx.update(productRef, {
        name: normalizedInput.name,
        sku: normalizedInput.sku,
        category: normalizedInput.category,
        price: normalizedInput.price,
        quantity: nextQuantity,
        lowStockThreshold: normalizedInput.lowStockThreshold,
        updatedAt: serverTimestamp(),
      });

      if (diff !== 0) {
        const movementRef = doc(collection(db, 'stockMovements'));
        tx.set(movementRef, {
          ownerId: userId,
          productId,
          productName: normalizedInput.name,
          productSku: normalizedInput.sku,
          type: diff > 0 ? 'in' : 'out',
          quantityChange: Math.abs(diff),
          previousQuantity: prevQuantity,
          newQuantity: nextQuantity,
          note: 'Updated via product edit',
          createdAt: serverTimestamp(),
        });
      }
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  const path = `products/${productId}`;
  try {
    await deleteDoc(doc(db, 'products', productId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function adjustProductStock(
  userId: string,
  input: StockAdjustmentInput
): Promise<void> {
  const quantityChange = Math.trunc(input.quantityChange);
  const note = input.note.trim().slice(0, VALIDATION_LIMITS.NOTE_MAX);

  if (!input.productId) {
    throw new ValidationError('Please select a product.');
  }
  if (!Number.isInteger(quantityChange) || quantityChange < VALIDATION_LIMITS.MOVEMENT_MIN) {
    throw new ValidationError('Adjustment quantity must be a whole number of at least 1.');
  }
  if (quantityChange > VALIDATION_LIMITS.QUANTITY_MAX) {
    throw new ValidationError(`Adjustment quantity cannot exceed ${VALIDATION_LIMITS.QUANTITY_MAX.toLocaleString()}.`);
  }

  const productRef = doc(db, 'products', input.productId);
  const path = `products/${input.productId}`;

  try {
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(productRef);
      if (!snap.exists()) {
        throw new ValidationError('Selected product was not found.');
      }

      const data = snap.data();
      const previousQuantity = Number(data.quantity ?? 0);
      const newQuantity =
        input.type === 'in'
          ? previousQuantity + quantityChange
          : previousQuantity - quantityChange;

      if (newQuantity < 0) {
        throw new ValidationError(
          `Cannot decrease stock by ${quantityChange}. Only ${previousQuantity} units are currently in stock.`
        );
      }

      if (newQuantity > VALIDATION_LIMITS.QUANTITY_MAX) {
        throw new ValidationError(
          `Resulting stock cannot exceed ${VALIDATION_LIMITS.QUANTITY_MAX.toLocaleString()} units.`
        );
      }

      tx.update(productRef, {
        quantity: newQuantity,
        updatedAt: serverTimestamp(),
      });

      const movementRef = doc(collection(db, 'stockMovements'));
      tx.set(movementRef, {
        ownerId: userId,
        productId: input.productId,
        productName: String(data.name ?? ''),
        productSku: String(data.sku ?? ''),
        type: input.type,
        quantityChange,
        previousQuantity,
        newQuantity,
        note: note || (input.type === 'in' ? 'Manual stock addition' : 'Manual stock deduction'),
        createdAt: serverTimestamp(),
      });
    });
  } catch (error) {
    if (error instanceof ValidationError) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export function calculateDashboardMetrics(products: Product[]): DashboardMetrics {
  let totalUnits = 0;
  let totalInventoryValue = 0;
  let lowStockCount = 0;
  let outOfStockCount = 0;
  let inStockCount = 0;

  for (const p of products) {
    totalUnits += p.quantity;
    totalInventoryValue += p.price * p.quantity;
    const status = getStockStatus(p);
    if (status === 'out-of-stock') {
      outOfStockCount += 1;
    } else if (status === 'low-stock') {
      lowStockCount += 1;
    } else {
      inStockCount += 1;
    }
  }

  return {
    totalProducts: products.length,
    totalUnits,
    totalInventoryValue,
    lowStockCount,
    outOfStockCount,
    inStockCount,
  };
}

export function calculateCategorySummaries(products: Product[]): CategorySummary[] {
  const map = new Map<ProductCategory, CategorySummary>();

  for (const category of PRODUCT_CATEGORIES) {
    map.set(category, {
      category,
      productCount: 0,
      totalUnits: 0,
      totalValue: 0,
      lowStockCount: 0,
    });
  }

  for (const p of products) {
    const entry = map.get(p.category);
    if (!entry) continue;
    entry.productCount += 1;
    entry.totalUnits += p.quantity;
    entry.totalValue += p.price * p.quantity;
    if (getStockStatus(p) !== 'in-stock') {
      entry.lowStockCount += 1;
    }
  }

  return Array.from(map.values()).filter((c) => c.productCount > 0);
}

export async function exportLowStockReportCsv(lowStockProducts: Product[]): Promise<void> {
  const rows = lowStockProducts.map((p) => {
    const status = getStockStatus(p);
    return {
      sku: p.sku,
      name: p.name,
      category: p.category,
      quantity: p.quantity,
      lowStockThreshold: p.lowStockThreshold,
      unitPrice: p.price,
      status: status === 'out-of-stock' ? 'Out of Stock' : 'Low Stock',
    };
  });

  const response = await fetch('/api/reports/export-csv', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ rows }),
  });

  if (!response.ok) {
    throw new Error('Failed to generate low-stock CSV report.');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = `stockpilot-low-stock-report-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
