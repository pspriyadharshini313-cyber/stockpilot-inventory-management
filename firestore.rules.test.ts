/**
 * StockPilot Firestore Security Rules Specification & Verification Matrix
 * Maps each of the Dirty Dozen adversarial payloads to expected PERMISSION_DENIED assertions
 * and verifies legitimate CRUD + transactional stock movement operations.
 */

export interface SecurityTestCase {
  id: number;
  name: string;
  operation: 'create' | 'update' | 'delete' | 'get' | 'list';
  path: string;
  auth: { uid: string; emailVerified: boolean } | null;
  payload?: Record<string, unknown>;
  expected: 'ALLOW' | 'PERMISSION_DENIED';
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 1,
    name: 'Unauthenticated Product Create',
    operation: 'create',
    path: '/products/prod_001',
    auth: null,
    payload: { ownerId: 'user_a', name: 'Keyboard', sku: 'KB-01', category: 'Electronics', price: 99, quantity: 10, lowStockThreshold: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 2,
    name: 'Unverified Email Write',
    operation: 'create',
    path: '/products/prod_002',
    auth: { uid: 'user_a', emailVerified: false },
    payload: { ownerId: 'user_a', name: 'Keyboard', sku: 'KB-01', category: 'Electronics', price: 99, quantity: 10, lowStockThreshold: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 3,
    name: 'Cross-Tenant Owner Spoofing',
    operation: 'create',
    path: '/products/prod_003',
    auth: { uid: 'attacker_uid', emailVerified: true },
    payload: { ownerId: 'victim_uid', name: 'Keyboard', sku: 'KB-01', category: 'Electronics', price: 99, quantity: 10, lowStockThreshold: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 4,
    name: 'Negative Stock Quantity',
    operation: 'create',
    path: '/products/prod_004',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_a', name: 'Keyboard', sku: 'KB-01', category: 'Electronics', price: 99, quantity: -1, lowStockThreshold: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 5,
    name: 'Ghost Shadow Field Injection',
    operation: 'create',
    path: '/products/prod_005',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_a', name: 'Keyboard', sku: 'KB-01', category: 'Electronics', price: 99, quantity: 10, lowStockThreshold: 5, isAdmin: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 6,
    name: 'Invalid SKU Format',
    operation: 'create',
    path: '/products/prod_006',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_a', name: 'Keyboard', sku: 'bad sku!', category: 'Electronics', price: 99, quantity: 10, lowStockThreshold: 5 },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 7,
    name: 'Client-Forged Timestamp',
    operation: 'create',
    path: '/products/prod_007',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_a', name: 'Keyboard', sku: 'KB-01', category: 'Electronics', price: 99, quantity: 10, lowStockThreshold: 5, createdAt: '2020-01-01T00:00:00Z' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 8,
    name: 'Cross-Tenant Blanket List Query',
    operation: 'list',
    path: '/products',
    auth: { uid: 'user_a', emailVerified: true },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 9,
    name: 'Immutable ownerId Tampering',
    operation: 'update',
    path: '/products/prod_001',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_b' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 10,
    name: 'Orphaned Stock Movement',
    operation: 'create',
    path: '/stockMovements/mov_001',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_a', productId: 'missing_prod', productName: 'Ghost', productSku: 'GH-01', type: 'in', quantityChange: 5, previousQuantity: 0, newQuantity: 5, note: 'Fake' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 11,
    name: 'Forged Negative Stock Math',
    operation: 'create',
    path: '/stockMovements/mov_002',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { ownerId: 'user_a', productId: 'prod_001', productName: 'Keyboard', productSku: 'KB-01', type: 'out', quantityChange: 20, previousQuantity: 5, newQuantity: -15, note: 'Overdraw' },
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 12,
    name: 'Stock Movement Log Tampering',
    operation: 'update',
    path: '/stockMovements/mov_001',
    auth: { uid: 'user_a', emailVerified: true },
    payload: { quantityChange: 999 },
    expected: 'PERMISSION_DENIED',
  },
];
