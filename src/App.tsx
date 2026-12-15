import { onAuthStateChanged } from 'firebase/auth';
import { ArrowRight, Search } from 'lucide-react';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AdminView } from './components/AdminView';
import { CartDrawer } from './components/CartDrawer';
import { CheckoutView } from './components/CheckoutView';
import { Header } from './components/Header';
import { OrdersView } from './components/OrdersView';
import { ProductDetailModal } from './components/ProductDetailModal';
import { ProductImage } from './components/ProductImage';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase';
import {
  PRODUCT_CATEGORIES,
  type AppView,
  type CartItem,
  type Order,
  type Product,
  type UserProfile,
} from './types';
import {
  addItemToCart,
  calculateCartTotals,
  formatCurrency,
  removeCartItem,
  updateCartItemQuantity,
} from './utils/storeLogic';

const CART_STORAGE_KEY = 'atelier_nord_cart_v1';

function loadInitialCart(): CartItem[] {
  try {
    const raw = localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [activeView, setActiveView] = useState<AppView>('shop');
  const [products, setProducts] = useState<Product[]>([]);
  const [productsLoading, setProductsLoading] = useState(true);
  const [productsError, setProductsError] = useState<string | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'featured' | 'price_asc' | 'price_desc'>('featured');

  const [cart, setCart] = useState<CartItem[]>(loadInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [userProfile, setUserProfile] = useState<UserProfile | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [recentOrder, setRecentOrder] = useState<Order | null>(null);

  const showToast = useCallback((message: string) => {
    setToastMessage(message);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === message ? null : prev));
    }, 2600);
  }, []);

  const fetchProducts = useCallback(async () => {
    setProductsLoading(true);
    setProductsError(null);
    try {
      const res = await fetch('/api/products');
      const data = (await res.json()) as { products?: Product[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to load catalog.');
      setProducts(data.products ?? []);
    } catch (err) {
      setProductsError(
        err instanceof Error ? err.message : 'Unable to load products.',
      );
    } finally {
      setProductsLoading(false);
    }
  }, []);

  useEffect(() => {
    void fetchProducts();
  }, [fetchProducts]);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // Ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (!firebaseUser) {
        setUserProfile(null);
        setAuthLoading(false);
        return;
      }

      try {
        const res = await authFetch('/api/me');
        const data = (await res.json()) as { user?: UserProfile };
        if (res.ok && data.user) {
          setUserProfile(data.user);
        } else {
          setUserProfile(null);
        }
      } catch (err) {
        console.error('Failed to sync account profile:', err);
        setUserProfile(null);
      } finally {
        setAuthLoading(false);
      }
    });

    return () => unsubscribe();
  }, []);

  const handleSignIn = async () => {
    try {
      await signInWithGoogle();
    } catch (err) {
      console.error('Sign-in failed:', err);
      showToast('Sign-in was cancelled or blocked.');
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setUserProfile(null);
    if (activeView === 'admin') setActiveView('shop');
    showToast('Signed out.');
  };

  const handleAddToCart = (product: Product, quantity = 1) => {
    setCart((prev) => addItemToCart(prev, product, quantity));
    showToast(`Added ${product.name} to bag`);
  };

  const handleUpdateQuantity = (productId: number, nextQuantity: number) => {
    setCart((prev) => updateCartItemQuantity(prev, productId, nextQuantity));
  };

  const handleRemoveItem = (productId: number) => {
    setCart((prev) => removeCartItem(prev, productId));
  };

  const handleOrderPlaced = (order: Order) => {
    setCart([]);
    setRecentOrder(order);
    setActiveView('orders');
    void fetchProducts();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((p) => {
      const matchesCategory =
        selectedCategory === 'All' || p.category === selectedCategory;
      const matchesSearch =
        !query ||
        p.name.toLowerCase().includes(query) ||
        p.category.toLowerCase().includes(query) ||
        p.description.toLowerCase().includes(query) ||
        p.sku.toLowerCase().includes(query);
      return matchesCategory && matchesSearch;
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.priceCents - b.priceCents);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.priceCents - a.priceCents);
    }
    return [...list].sort(
      (a, b) => Number(b.featured) - Number(a.featured) || a.id - b.id,
    );
  }, [products, selectedCategory, searchQuery, sortBy]);

  const { itemCount } = calculateCartTotals(cart);

  return (
    <div className="min-h-screen flex flex-col bg-white text-zinc-900">
      <Header
        activeView={activeView}
        onNavigate={(view) => {
          setActiveView(view);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        cartCount={itemCount}
        onOpenCart={() => {
          setToastMessage(null);
          setCartOpen(true);
        }}
        userProfile={userProfile}
        authLoading={authLoading}
        onSignIn={handleSignIn}
        onSignOut={handleSignOut}
      />

      <main className="flex-1">
        {activeView === 'shop' && (
          <>
            {/* Editorial Storefront Hero */}
            <section className="max-w-[1280px] mx-auto px-6 pt-8 pb-16 sm:pt-12 sm:pb-20">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch">
                <div className="lg:col-span-5 flex flex-col justify-center py-4 lg:py-8">
                  <p className="text-xs text-zinc-500 mb-4 tracking-wide">
                    Autumn–Winter Collection
                  </p>
                  <h1 className="font-display text-4xl sm:text-5xl font-medium tracking-tight text-zinc-900 leading-[1.1] text-balance mb-5">
                    Quiet objects for rooms built to last
                  </h1>
                  <p className="text-[15px] leading-relaxed text-zinc-600 max-w-md mb-8">
                    Small-batch lighting, solid white oak seating, and matte stoneware crafted for calm workspaces and sunlit homes.
                  </p>
                  <div className="flex items-center gap-4">
                    <a
                      href="#collection"
                      className="inline-flex items-center gap-2 px-5 py-3 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors whitespace-nowrap"
                    >
                      Browse Collection
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </a>
                    <button
                      type="button"
                      onClick={() => setActiveView('orders')}
                      className="text-sm font-medium text-zinc-700 hover:text-zinc-900 underline underline-offset-4 cursor-pointer whitespace-nowrap"
                    >
                      Track an Order
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7">
                  <div className="w-full h-full min-h-[300px] sm:min-h-[420px] rounded-lg overflow-hidden bg-zinc-100">
                    <ProductImage
                      src="/src/assets/images/hero_atelier_lounge_1797309345297.jpg"
                      alt="Nordic oak lounge chair and brushed brass floor lamp in sunlit room"
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>
              </div>
            </section>

            {/* Product Collection Grid */}
            <section
              id="collection"
              className="max-w-[1280px] mx-auto px-6 py-12 sm:py-16 border-t border-zinc-200"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6 mb-10">
                <div>
                  <h2 className="font-display text-2xl sm:text-3xl font-medium text-zinc-900 tracking-tight">
                    Featured Collection
                  </h2>
                  <p className="text-sm text-zinc-500 mt-1 tabular-nums">
                    Showing {filteredProducts.length} of {products.length} pieces
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                  <div className="relative">
                    <Search
                      className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Search objects..."
                      aria-label="Search products"
                      className="w-full sm:w-56 pl-9 pr-3 py-2 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                    />
                  </div>

                  <select
                    aria-label="Sort products"
                    value={sortBy}
                    onChange={(e) =>
                      setSortBy(e.target.value as 'featured' | 'price_asc' | 'price_desc')
                    }
                    className="px-3 py-2 text-sm border border-zinc-300 rounded-md bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  >
                    <option value="featured">Featured</option>
                    <option value="price_asc">Price: Low to High</option>
                    <option value="price_desc">Price: High to Low</option>
                  </select>
                </div>
              </div>

              {/* Interactive Category Filter Tabs */}
              <div
                role="tablist"
                aria-label="Filter products by category"
                className="flex flex-wrap items-center gap-1 p-1 bg-zinc-100 rounded-lg mb-10 w-fit"
              >
                {['All', ...PRODUCT_CATEGORIES].map((cat) => {
                  const active = selectedCategory === cat;
                  return (
                    <button
                      key={cat}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedCategory(cat)}
                      className={`px-3.5 py-1.5 text-sm font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'bg-white text-zinc-900 shadow-xs'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      {cat}
                    </button>
                  );
                })}
              </div>

              {productsLoading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
                  {[1, 2, 3, 4, 5, 6].map((n) => (
                    <div key={n} className="space-y-3 animate-pulse">
                      <div className="aspect-[4/3] bg-zinc-100 rounded-lg" />
                      <div className="h-3 w-24 bg-zinc-100 rounded" />
                      <div className="h-5 w-48 bg-zinc-100 rounded" />
                    </div>
                  ))}
                </div>
              ) : productsError ? (
                <div
                  role="alert"
                  className="border border-red-200 bg-red-50 rounded-lg p-6 text-sm text-red-800 flex items-center justify-between gap-4"
                >
                  <span>{productsError}</span>
                  <button
                    type="button"
                    onClick={() => void fetchProducts()}
                    className="px-4 py-1.5 bg-zinc-900 text-white text-xs font-medium rounded-md cursor-pointer"
                  >
                    Retry
                  </button>
                </div>
              ) : filteredProducts.length === 0 ? (
                <div className="py-16 text-center border border-zinc-200 rounded-lg">
                  <p className="text-base font-medium text-zinc-900 mb-1">
                    No matching products
                  </p>
                  <p className="text-sm text-zinc-500 mb-5">
                    Try clearing your search or choosing another category.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedCategory('All');
                      setSearchQuery('');
                    }}
                    className="px-4 py-2 text-sm font-medium bg-zinc-900 text-white rounded-md cursor-pointer"
                  >
                    Reset Filters
                  </button>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-12">
                  {filteredProducts.map((product) => {
                    const outOfStock = product.stock <= 0;
                    return (
                      <article
                        key={product.id}
                        className="group flex flex-col"
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedProduct(product)}
                          className="w-full aspect-[4/3] rounded-lg overflow-hidden bg-zinc-100 mb-4 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-900"
                        >
                          <ProductImage
                            src={product.imageUrl}
                            alt={product.name}
                            className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                          />
                        </button>

                        <p className="text-xs text-zinc-500 flex items-center gap-2 mb-1.5">
                          <span>{product.category}</span>
                          <span aria-hidden="true">·</span>
                          <span className={outOfStock ? 'text-red-700' : 'text-zinc-500'}>
                            {outOfStock
                              ? 'Out of stock'
                              : product.stock <= 5
                                ? `Only ${product.stock} left`
                                : 'In stock'}
                          </span>
                        </p>

                        <div className="flex items-baseline justify-between gap-4 mb-3">
                          <button
                            type="button"
                            onClick={() => setSelectedProduct(product)}
                            className="text-left text-base font-semibold text-zinc-900 hover:underline underline-offset-4 cursor-pointer truncate"
                          >
                            {product.name}
                          </button>
                          <span className="font-mono text-[15px] text-zinc-900 tabular-nums shrink-0">
                            {formatCurrency(product.priceCents)}
                          </span>
                        </div>

                        <div className="mt-auto pt-1 flex items-center justify-between gap-3">
                          <button
                            type="button"
                            disabled={outOfStock}
                            onClick={() => handleAddToCart(product, 1)}
                            className="w-full py-2 px-4 text-sm font-medium border border-zinc-900 text-zinc-900 rounded-md hover:bg-zinc-900 hover:text-white disabled:border-zinc-200 disabled:text-zinc-400 disabled:hover:bg-transparent transition-colors cursor-pointer disabled:cursor-not-allowed"
                          >
                            {outOfStock ? 'Sold Out' : 'Add to Bag'}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Craftsmanship & Fulfillment Guarantees */}
            <section className="max-w-[1280px] mx-auto px-6 py-16 border-t border-zinc-200">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-10">
                <div>
                  <h3 className="font-display text-lg font-medium text-zinc-900 mb-2">
                    Honest Materials
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-600">
                    Kiln-dried European oak, anodized aluminum, raw Belgian linen, and matte iron-rich stoneware built for decades of daily use.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-lg font-medium text-zinc-900 mb-2">
                    Complimentary Delivery
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-600">
                    Orders above $250 ship free with protective double-walled packaging and live status updates from confirmation to delivery.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-lg font-medium text-zinc-900 mb-2">
                    30-Day Returns
                  </h3>
                  <p className="text-sm leading-relaxed text-zinc-600">
                    Live with any piece in your own light. If it doesn’t suit the room, return it within thirty days for a full refund.
                  </p>
                </div>
              </div>
            </section>
          </>
        )}

        {activeView === 'checkout' && (
          <CheckoutView
            items={cart}
            userProfile={userProfile}
            onSignIn={handleSignIn}
            onBackToShop={() => setActiveView('shop')}
            onOrderPlaced={handleOrderPlaced}
          />
        )}

        {activeView === 'orders' && (
          <OrdersView
            userProfile={userProfile}
            onSignIn={handleSignIn}
            recentOrder={recentOrder}
            onClearRecentOrder={() => setRecentOrder(null)}
          />
        )}

        {activeView === 'admin' && (
          <AdminView
            userProfile={userProfile}
            onSignIn={handleSignIn}
            products={products}
            onRefreshProducts={fetchProducts}
          />
        )}
      </main>

      <footer className="border-t border-zinc-200 bg-zinc-50/50">
        <div className="max-w-[1280px] mx-auto px-6 py-10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-zinc-500">
          <p className="font-display text-base text-zinc-900">Atelier Nord</p>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveView('shop')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => setActiveView('orders')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Orders
            </button>
            <button
              type="button"
              onClick={() => setActiveView('admin')}
              className="hover:text-zinc-900 cursor-pointer"
            >
              Admin
            </button>
          </div>
          <p className="text-xs">© 2026 Atelier Nord</p>
        </div>
      </footer>

      <CartDrawer
        open={cartOpen}
        items={cart}
        onClose={() => setCartOpen(false)}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onCheckout={() => {
          setCartOpen(false);
          setActiveView('checkout');
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
      />

      <ProductDetailModal
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
        onAddToCart={handleAddToCart}
      />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 px-5 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md shadow-lg whitespace-nowrap"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
