import { Lock, Pencil, Plus, Trash2, X } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  IMAGE_PRESETS,
  PRODUCT_CATEGORIES,
  type Order,
  type OrderStatus,
  type Product,
  type UserProfile,
} from '../types';
import { authFetch } from '../lib/firebase';
import { formatCurrency } from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

interface AdminViewProps {
  userProfile: UserProfile | null;
  onSignIn: () => void;
  products: Product[];
  onRefreshProducts: () => Promise<void>;
}

interface ProductFormState {
  name: string;
  sku: string;
  category: string;
  priceDollars: string;
  stock: string;
  description: string;
  imageUrl: string;
  featured: boolean;
}

const emptyForm: ProductFormState = {
  name: '',
  sku: '',
  category: 'Lighting',
  priceDollars: '120',
  stock: '10',
  description: '',
  imageUrl: IMAGE_PRESETS[0].url,
  featured: false,
};

export function AdminView({
  userProfile,
  onSignIn,
  products,
  onRefreshProducts,
}: AdminViewProps) {
  const [tab, setTab] = useState<'products' | 'orders'>('products');
  const [orders, setOrders] = useState<Order[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState<ProductFormState>(emptyForm);
  const [saving, setSaving] = useState(false);

  const isAdmin = userProfile?.role === 'admin';

  const loadOrders = async () => {
    if (!isAdmin) return;
    setOrdersLoading(true);
    try {
      const res = await authFetch('/api/admin/orders');
      const data = (await res.json()) as { orders?: Order[]; error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to load orders.');
      setOrders(data.orders ?? []);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to load orders.',
      });
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadOrders();
    }
  }, [isAdmin]);

  if (!userProfile) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <Lock className="h-9 w-9 text-zinc-400 stroke-[1.25] mx-auto mb-4" aria-hidden="true" />
        <h1 className="font-display text-3xl font-medium text-zinc-900 mb-3">
          Admin Console
        </h1>
        <p className="text-sm text-zinc-600 mb-8">
          Sign in with an administrator account to manage inventory, pricing, and customer orders.
        </p>
        <button
          type="button"
          onClick={onSignIn}
          className="px-5 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          Sign in with Google
        </button>
      </div>
    );
  }

  if (!isAdmin) {
    return (
      <div className="max-w-lg mx-auto px-6 py-24 text-center">
        <Lock className="h-9 w-9 text-zinc-400 stroke-[1.25] mx-auto mb-4" aria-hidden="true" />
        <h1 className="font-display text-3xl font-medium text-zinc-900 mb-3">
          Restricted Access
        </h1>
        <p className="text-sm text-zinc-600 mb-2">
          Signed in as <span className="font-medium text-zinc-900">{userProfile.email}</span> ({userProfile.role}).
        </p>
        <p className="text-sm text-zinc-500">
          Administrator privileges are required to edit products or manage store orders.
        </p>
      </div>
    );
  }

  const totalRevenueCents = orders
    .filter((o) => o.status !== 'cancelled')
    .reduce((sum, o) => sum + o.totalCents, 0);
  const lowStockCount = products.filter((p) => p.stock <= 5).length;

  const openCreateModal = () => {
    setEditingProduct(null);
    setForm(emptyForm);
    setModalOpen(true);
    setFeedback(null);
  };

  const openEditModal = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      priceDollars: (product.priceCents / 100).toFixed(2),
      stock: String(product.stock),
      description: product.description,
      imageUrl: product.imageUrl,
      featured: product.featured,
    });
    setModalOpen(true);
    setFeedback(null);
  };

  const handleSaveProduct = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);

    const priceCents = Math.round(Number.parseFloat(form.priceDollars) * 100);
    const stock = Number.parseInt(form.stock, 10);

    if (!Number.isFinite(priceCents) || priceCents < 100) {
      setFeedback({ type: 'error', text: 'Enter a valid price of at least $1.00.' });
      setSaving(false);
      return;
    }
    if (!Number.isInteger(stock) || stock < 0) {
      setFeedback({ type: 'error', text: 'Enter a valid stock count (0 or higher).' });
      setSaving(false);
      return;
    }

    try {
      const payload = {
        name: form.name.trim(),
        sku: form.sku.trim(),
        category: form.category,
        description: form.description.trim(),
        priceCents,
        stock,
        imageUrl: form.imageUrl.trim(),
        featured: form.featured,
      };

      const url = editingProduct
        ? `/api/products/${editingProduct.id}`
        : '/api/products';
      const method = editingProduct ? 'PUT' : 'POST';

      const res = await authFetch(url, {
        method,
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Failed to save product.');

      await onRefreshProducts();
      setModalOpen(false);
      setFeedback({
        type: 'success',
        text: editingProduct
          ? `Updated "${payload.name}".`
          : `Added "${payload.name}" to the catalog.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save product.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    setFeedback(null);
    try {
      const res = await authFetch(`/api/products/${product.id}`, {
        method: 'DELETE',
      });
      const data = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(data.error ?? 'Could not delete product.');
      await onRefreshProducts();
      setFeedback({ type: 'success', text: `Deleted "${product.name}".` });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Could not delete product.',
      });
    }
  };

  const handleOrderStatusChange = async (orderId: number, status: OrderStatus) => {
    setFeedback(null);
    try {
      const res = await authFetch(`/api/admin/orders/${orderId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ status }),
      });
      const data = (await res.json()) as { order?: Order; error?: string };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? 'Failed to update status.');
      }
      setOrders((prev) =>
        prev.map((order) => (order.id === orderId ? data.order! : order)),
      );
      setFeedback({
        type: 'success',
        text: `Updated order ${data.order.orderNumber} to ${status}.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to update order status.',
      });
    }
  };

  return (
    <div className="max-w-[1200px] mx-auto px-6 py-10 sm:py-14 space-y-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-zinc-900 tracking-tight">
            Store Administration
          </h1>
          <p className="text-sm text-zinc-600 mt-1">
            Manage catalog inventory, pricing, and customer fulfillment.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          Add Product
        </button>
      </div>

      {/* Summary KPI Row */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-6 border-b border-zinc-200 pb-8">
        <div>
          <p className="text-xs text-zinc-500">Products</p>
          <p className="font-mono text-2xl font-medium text-zinc-900 tabular-nums mt-1">
            {products.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Low Stock (≤ 5)</p>
          <p className="font-mono text-2xl font-medium text-zinc-900 tabular-nums mt-1">
            {lowStockCount}
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Total Orders</p>
          <p className="font-mono text-2xl font-medium text-zinc-900 tabular-nums mt-1">
            {orders.length}
          </p>
        </div>
        <div>
          <p className="text-xs text-zinc-500">Gross Revenue</p>
          <p className="font-mono text-2xl font-medium text-zinc-900 tabular-nums mt-1">
            {formatCurrency(totalRevenueCents)}
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`px-4 py-3 rounded-md text-sm border ${
            feedback.type === 'error'
              ? 'bg-red-50 border-red-200 text-red-800'
              : 'bg-zinc-50 border-zinc-300 text-zinc-900'
          }`}
        >
          {feedback.text}
        </div>
      )}

      {/* Segmented Tabs */}
      <div className="inline-flex items-center gap-1 p-1 bg-zinc-100 rounded-lg">
        <button
          type="button"
          onClick={() => setTab('products')}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'products'
              ? 'bg-white text-zinc-900 shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Products ({products.length})
        </button>
        <button
          type="button"
          onClick={() => {
            setTab('orders');
            void loadOrders();
          }}
          className={`px-4 py-1.5 text-sm font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
            tab === 'orders'
              ? 'bg-white text-zinc-900 shadow-xs'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          Orders ({orders.length})
        </button>
      </div>

      {tab === 'products' ? (
        <div className="overflow-x-auto border border-zinc-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-medium text-zinc-500">
                <th className="py-3 px-4">Product</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">SKU</th>
                <th className="py-3 px-4 text-right">Price</th>
                <th className="py-3 px-4 text-right">Stock</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-sm">
              {products.map((product) => (
                <tr key={product.id} className="hover:bg-zinc-50/70">
                  <td className="py-3.5 px-4">
                    <div className="flex items-center gap-3 min-w-[200px]">
                      <div className="w-11 h-11 rounded bg-zinc-100 overflow-hidden shrink-0">
                        <ProductImage
                          src={product.imageUrl}
                          alt={product.name}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <span className="font-medium text-zinc-900">
                        {product.name}
                      </span>
                    </div>
                  </td>
                  <td className="py-3.5 px-4 text-zinc-600 whitespace-nowrap">
                    {product.category}
                  </td>
                  <td className="py-3.5 px-4 font-mono text-xs text-zinc-600 whitespace-nowrap">
                    {product.sku}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-zinc-900 tabular-nums whitespace-nowrap">
                    {formatCurrency(product.priceCents)}
                  </td>
                  <td
                    className={`py-3.5 px-4 text-right font-mono tabular-nums whitespace-nowrap ${
                      product.stock <= 5 ? 'text-red-700 font-medium' : 'text-zinc-700'
                    }`}
                  >
                    {product.stock}
                  </td>
                  <td className="py-3.5 px-4 text-right whitespace-nowrap">
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(product)}
                        aria-label={`Edit ${product.name}`}
                        className="p-2 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-md cursor-pointer"
                      >
                        <Pencil className="h-4 w-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteProduct(product)}
                        aria-label={`Delete ${product.name}`}
                        className="p-2 text-zinc-500 hover:text-red-700 hover:bg-red-50 rounded-md cursor-pointer"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : ordersLoading ? (
        <p className="text-sm text-zinc-500 py-8">Loading store orders...</p>
      ) : orders.length === 0 ? (
        <div className="border border-zinc-200 rounded-lg p-8 text-center">
          <p className="text-sm font-medium text-zinc-900">No orders yet</p>
          <p className="text-sm text-zinc-500 mt-1">
            Customer orders will appear here for fulfillment updates.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto border border-zinc-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-zinc-50 border-b border-zinc-200 text-xs font-medium text-zinc-500">
                <th className="py-3 px-4">Order</th>
                <th className="py-3 px-4">Customer</th>
                <th className="py-3 px-4">Date</th>
                <th className="py-3 px-4 text-right">Total</th>
                <th className="py-3 px-4">Fulfillment Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-200 text-sm">
              {orders.map((order) => (
                <tr key={order.id} className="hover:bg-zinc-50/70">
                  <td className="py-3.5 px-4 font-mono text-xs font-medium text-zinc-900 whitespace-nowrap">
                    {order.orderNumber}
                  </td>
                  <td className="py-3.5 px-4">
                    <p className="text-zinc-900 font-medium">{order.customerName}</p>
                    <p className="text-xs text-zinc-500">{order.customerEmail}</p>
                  </td>
                  <td className="py-3.5 px-4 text-zinc-600 whitespace-nowrap">
                    {new Date(order.createdAt).toLocaleDateString()}
                  </td>
                  <td className="py-3.5 px-4 text-right font-mono text-zinc-900 tabular-nums whitespace-nowrap">
                    {formatCurrency(order.totalCents)}
                  </td>
                  <td className="py-3.5 px-4 whitespace-nowrap">
                    <select
                      aria-label={`Status for order ${order.orderNumber}`}
                      value={order.status}
                      onChange={(e) =>
                        handleOrderStatusChange(order.id, e.target.value as OrderStatus)
                      }
                      className="px-2.5 py-1.5 text-xs font-medium border border-zinc-300 rounded-md bg-white text-zinc-900 focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    >
                      <option value="confirmed">Confirmed</option>
                      <option value="processing">Preparing Shipment</option>
                      <option value="shipped">Shipped</option>
                      <option value="delivered">Delivered</option>
                      <option value="cancelled">Cancelled</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Create / Edit Product Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-modal-title"
        >
          <div className="bg-white w-full max-w-xl rounded-lg shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
            <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between">
              <h2
                id="product-modal-title"
                className="font-display text-xl font-medium text-zinc-900"
              >
                {editingProduct ? 'Edit Product' : 'Add Product'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                aria-label="Close product form"
                className="p-1.5 text-zinc-500 hover:text-zinc-900 rounded-md cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form
              onSubmit={handleSaveProduct}
              className="p-6 space-y-4 overflow-y-auto"
            >
              <div>
                <label htmlFor="prod-name" className="block text-sm font-medium text-zinc-700 mb-1">
                  Product Name
                </label>
                <input
                  id="prod-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-sku" className="block text-sm font-medium text-zinc-700 mb-1">
                    SKU
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    required
                    value={form.sku}
                    onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900"
                    placeholder="AN-LMP-03"
                  />
                </div>
                <div>
                  <label htmlFor="prod-category" className="block text-sm font-medium text-zinc-700 mb-1">
                    Category
                  </label>
                  <select
                    id="prod-category"
                    value={form.category}
                    onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))}
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  >
                    {PRODUCT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label htmlFor="prod-price" className="block text-sm font-medium text-zinc-700 mb-1">
                    Price (USD)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    min="1"
                    step="0.01"
                    required
                    value={form.priceDollars}
                    onChange={(e) => setForm((f) => ({ ...f, priceDollars: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
                <div>
                  <label htmlFor="prod-stock" className="block text-sm font-medium text-zinc-700 mb-1">
                    Stock Quantity
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    min="0"
                    step="1"
                    required
                    value={form.stock}
                    onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                    className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="prod-image" className="block text-sm font-medium text-zinc-700 mb-1">
                  Image Preset
                </label>
                <select
                  id="prod-image"
                  value={form.imageUrl}
                  onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-zinc-900"
                >
                  {IMAGE_PRESETS.map((preset) => (
                    <option key={preset.url} value={preset.url}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="prod-description" className="block text-sm font-medium text-zinc-700 mb-1">
                  Description
                </label>
                <textarea
                  id="prod-description"
                  rows={3}
                  required
                  minLength={10}
                  value={form.description}
                  onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900"
                />
              </div>

              <label className="inline-flex items-center gap-2 text-sm text-zinc-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.featured}
                  onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                  className="accent-zinc-900"
                />
                Feature this product first in the catalog
              </label>

              <div className="pt-4 border-t border-zinc-200 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 text-sm text-zinc-700 hover:text-zinc-900 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {saving ? 'Saving...' : editingProduct ? 'Save Changes' : 'Create Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
