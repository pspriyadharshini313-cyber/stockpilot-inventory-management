import React, { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { AlertCircle } from 'lucide-react';
import {
  getStockStatus,
  type NavSection,
  type Product,
  type ProductInput,
  type StockAdjustmentInput,
  type StockMovement,
  type StockStatus,
} from './types/inventory';
import { auth, extractFriendlyErrorMessage } from './services/firebase';
import {
  adjustProductStock,
  createProduct,
  deleteProduct,
  ensureDemoWorkspace,
  loadSampleProducts,
  subscribeToProducts,
  subscribeToStockMovements,
  updateProduct,
} from './services/inventoryService';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AuthScreen } from './components/AuthScreen';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardView } from './components/DashboardView';
import { ProductsView } from './components/ProductsView';
import { StockView } from './components/StockView';
import { AnalyticsView } from './components/AnalyticsView';
import { ProductFormModal } from './components/ProductFormModal';
import { StockAdjustModal } from './components/StockAdjustModal';
import { ConfirmDeleteModal } from './components/ConfirmDeleteModal';

const StockPilotApp: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [products, setProducts] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [dataLoading, setDataLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  const [activeSection, setActiveSection] = useState<NavSection>('dashboard');
  const [productStatusFilter, setProductStatusFilter] = useState<'all' | StockStatus>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [productModalState, setProductModalState] = useState<{
    open: boolean;
    mode: 'create' | 'edit';
    product: Product | null;
  }>({ open: false, mode: 'create', product: null });

  const [adjustTarget, setAdjustTarget] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  // Firebase Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      if (!nextUser) {
        setProducts([]);
        setMovements([]);
        setDataLoading(false);
        setSyncError(null);
      }
    });
    return () => unsubscribe();
  }, []);

  // Firestore Workspace Initialization & Live Subscriptions
  useEffect(() => {
    if (!authReady || !user) {
      return;
    }

    let cancelled = false;
    let unsubProducts: (() => void) | undefined;
    let unsubMovements: (() => void) | undefined;

    setDataLoading(true);
    setSyncError(null);

    const init = async () => {
      try {
        await ensureDemoWorkspace(user.uid);
        if (cancelled) return;

        let productsReady = false;
        let movementsReady = false;

        unsubProducts = subscribeToProducts(
          user.uid,
          (items) => {
            if (cancelled) return;
            setProducts(items);
            productsReady = true;
            if (movementsReady) {
              setDataLoading(false);
            }
          },
          (err) => {
            if (cancelled) return;
            setSyncError(extractFriendlyErrorMessage(err));
            setDataLoading(false);
          }
        );

        unsubMovements = subscribeToStockMovements(
          user.uid,
          (items) => {
            if (cancelled) return;
            setMovements(items);
            movementsReady = true;
            if (productsReady) {
              setDataLoading(false);
            }
          },
          (err) => {
            if (cancelled) return;
            setSyncError(extractFriendlyErrorMessage(err));
            setDataLoading(false);
          }
        );
      } catch (err) {
        if (!cancelled) {
          setSyncError(extractFriendlyErrorMessage(err));
          setDataLoading(false);
        }
      }
    };

    void init();

    return () => {
      cancelled = true;
      unsubProducts?.();
      unsubMovements?.();
    };
  }, [authReady, user]);

  const lowStockAlertCount = useMemo(
    () => products.filter((p) => getStockStatus(p) !== 'in-stock').length,
    [products]
  );

  const handleNavigate = (
    section: NavSection,
    statusFilter?: 'all' | 'low-stock' | 'out-of-stock'
  ) => {
    setActiveSection(section);
    if (section === 'products' && statusFilter) {
      setProductStatusFilter(statusFilter);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
  };

  const handleSaveProduct = async (input: ProductInput) => {
    if (!user) return;
    if (productModalState.mode === 'create') {
      await createProduct(user.uid, input, products);
    } else if (productModalState.product) {
      await updateProduct(user.uid, productModalState.product.id, input, products);
    }
  };

  const handleAdjustStock = async (input: StockAdjustmentInput) => {
    if (!user) return;
    await adjustProductStock(user.uid, input);
  };

  const handleDeleteProduct = async (productId: string) => {
    await deleteProduct(productId);
  };

  const handleLoadSampleData = async () => {
    if (!user) return;
    try {
      await loadSampleProducts(user.uid, products);
    } catch (err) {
      setSyncError(extractFriendlyErrorMessage(err));
    }
  };

  if (!authReady) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-sm font-medium text-slate-600">Initializing StockPilot...</div>
      </div>
    );
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="min-h-screen bg-slate-50/70 flex">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => handleNavigate(sec)}
        user={user}
        onSignOut={handleSignOut}
        lowStockAlertCount={lowStockAlertCount}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <TopBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenAddProduct={() =>
            setProductModalState({ open: true, mode: 'create', product: null })
          }
        />

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1440px] w-full mx-auto">
          {syncError && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-xl bg-rose-50 border border-rose-200 flex items-start gap-3 text-sm text-rose-800"
            >
              <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              <div>
                <p className="font-medium text-rose-900">Firestore Sync Error</p>
                <p className="text-xs text-rose-700 mt-0.5">{syncError}</p>
              </div>
            </div>
          )}

          {activeSection === 'dashboard' && (
            <DashboardView
              products={products}
              movements={movements}
              loading={dataLoading}
              onNavigate={handleNavigate}
              onOpenAddProduct={() =>
                setProductModalState({ open: true, mode: 'create', product: null })
              }
              onOpenAdjustStock={(product) => setAdjustTarget(product)}
            />
          )}

          {activeSection === 'products' && (
            <ProductsView
              products={products}
              loading={dataLoading}
              statusFilter={productStatusFilter}
              onStatusFilterChange={setProductStatusFilter}
              onOpenAddProduct={() =>
                setProductModalState({ open: true, mode: 'create', product: null })
              }
              onOpenEditProduct={(product) =>
                setProductModalState({ open: true, mode: 'edit', product })
              }
              onOpenAdjustStock={(product) => setAdjustTarget(product)}
              onOpenDeleteProduct={(product) => setDeleteTarget(product)}
              onLoadSampleData={handleLoadSampleData}
            />
          )}

          {activeSection === 'stock' && (
            <StockView
              products={products}
              movements={movements}
              loading={dataLoading}
              onAdjustStock={handleAdjustStock}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              products={products}
              loading={dataLoading}
              onOpenAdjustStock={(product) => setAdjustTarget(product)}
            />
          )}
        </main>
      </div>

      {/* Add / Edit Product Modal */}
      {productModalState.open && (
        <ProductFormModal
          mode={productModalState.mode}
          initialProduct={productModalState.product}
          existingProducts={products}
          onClose={() =>
            setProductModalState({ open: false, mode: 'create', product: null })
          }
          onSubmit={handleSaveProduct}
        />
      )}

      {/* Adjust Stock Modal */}
      {adjustTarget && (
        <StockAdjustModal
          product={adjustTarget}
          onClose={() => setAdjustTarget(null)}
          onAdjust={handleAdjustStock}
        />
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <ConfirmDeleteModal
          product={deleteTarget}
          onCancel={() => setDeleteTarget(null)}
          onConfirm={handleDeleteProduct}
        />
      )}
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StockPilotApp />
    </ErrorBoundary>
  );
}
