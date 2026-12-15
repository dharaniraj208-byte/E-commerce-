import { CheckCircle2, Package, Search } from 'lucide-react';
import { useEffect, useState, type FormEvent } from 'react';
import {
  ORDER_STATUS_SEQUENCE,
  type Order,
  type OrderStatus,
  type UserProfile,
} from '../types';
import { authFetch } from '../lib/firebase';
import {
  formatCurrency,
  getOrderStatusLabel,
  getOrderStepIndex,
} from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

interface TrackedOrderSummary {
  id: number;
  orderNumber: string;
  status: OrderStatus;
  city: string;
  paymentMethod: string;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
  items: Order['items'];
}

interface OrdersViewProps {
  userProfile: UserProfile | null;
  onSignIn: () => void;
  recentOrder: Order | null;
  onClearRecentOrder: () => void;
}

function StatusStepper({ status }: { status: OrderStatus }) {
  const currentStep = getOrderStepIndex(status);

  if (status === 'cancelled') {
    return (
      <div className="py-3 text-sm font-medium text-red-700">
        Order Cancelled
      </div>
    );
  }

  return (
    <div className="grid grid-cols-4 gap-2 pt-2">
      {ORDER_STATUS_SEQUENCE.map((step, idx) => {
        const completed = idx <= currentStep;
        return (
          <div key={step} className="space-y-2">
            <div
              className={`h-1 rounded-full transition-colors ${
                completed ? 'bg-zinc-900' : 'bg-zinc-200'
              }`}
            />
            <p
              className={`text-xs leading-tight ${
                completed ? 'text-zinc-900 font-medium' : 'text-zinc-400'
              }`}
            >
              {getOrderStatusLabel(step)}
            </p>
          </div>
        );
      })}
    </div>
  );
}

export function OrdersView({
  userProfile,
  onSignIn,
  recentOrder,
  onClearRecentOrder,
}: OrdersViewProps) {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [lookupInput, setLookupInput] = useState('');
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);
  const [trackedOrder, setTrackedOrder] = useState<TrackedOrderSummary | null>(null);

  useEffect(() => {
    if (!userProfile) {
      setOrders([]);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);

    authFetch('/api/orders')
      .then(async (res) => {
        const data = (await res.json()) as { orders?: Order[]; error?: string };
        if (!res.ok) throw new Error(data.error ?? 'Failed to load orders.');
        if (!cancelled) {
          setOrders(data.orders ?? []);
        }
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to load orders.');
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [userProfile?.uid, recentOrder?.id]);

  const handleLookup = async (e: FormEvent) => {
    e.preventDefault();
    setLookupError(null);
    setTrackedOrder(null);
    const code = lookupInput.trim();
    if (!code) {
      setLookupError('Enter an order number such as AN-1042.');
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch(`/api/orders/track/${encodeURIComponent(code)}`);
      const data = (await res.json()) as {
        order?: TrackedOrderSummary;
        error?: string;
      };
      if (!res.ok || !data.order) {
        throw new Error(data.error ?? 'Order not found.');
      }
      setTrackedOrder(data.order);
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Order not found.');
    } finally {
      setLookupLoading(false);
    }
  };

  return (
    <div className="max-w-[1040px] mx-auto px-6 py-10 sm:py-14 space-y-12">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-zinc-200 pb-6">
        <div>
          <h1 className="font-display text-3xl sm:text-4xl font-medium text-zinc-900 tracking-tight">
            Orders & Tracking
          </h1>
          <p className="text-sm text-zinc-600 mt-1.5">
            Track shipments by order number or view your full purchase history.
          </p>
        </div>
      </div>

      {recentOrder && (
        <div
          role="status"
          className="border border-zinc-900 rounded-lg p-6 bg-zinc-50 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2 className="h-5 w-5 text-zinc-900 mt-0.5 shrink-0" aria-hidden="true" />
            <div>
              <p className="text-sm font-semibold text-zinc-900">
                Order {recentOrder.orderNumber} Confirmed — Preparing Shipment
              </p>
              <p className="text-xs text-zinc-600 mt-1 tabular-nums">
                Total {formatCurrency(recentOrder.totalCents)} ·{' '}
                {recentOrder.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Card Invoice'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClearRecentOrder}
            className="text-xs font-medium text-zinc-600 hover:text-zinc-900 whitespace-nowrap cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Order Lookup */}
      <section aria-labelledby="track-heading" className="space-y-4">
        <h2 id="track-heading" className="text-lg font-medium text-zinc-900">
          Quick Order Lookup
        </h2>
        <form onSubmit={handleLookup} className="flex flex-col sm:flex-row gap-3 max-w-lg">
          <div className="relative flex-1">
            <Search className="h-4 w-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2" aria-hidden="true" />
            <input
              type="text"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="Order number (e.g. AN-4821-390)"
              aria-label="Order number"
              className="w-full pl-9 pr-3 py-2.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900 font-mono"
            />
          </div>
          <button
            type="submit"
            disabled={lookupLoading}
            className="px-5 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap shrink-0"
          >
            {lookupLoading ? 'Searching...' : 'Track Order'}
          </button>
        </form>

        {lookupError && (
          <p role="alert" className="text-sm text-red-700">
            {lookupError}
          </p>
        )}

        {trackedOrder && (
          <div className="border border-zinc-200 rounded-lg p-6 space-y-5">
            <div className="flex flex-wrap items-baseline justify-between gap-3">
              <div>
                <p className="font-mono text-sm font-medium text-zinc-900">
                  {trackedOrder.orderNumber}
                </p>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Destination: {trackedOrder.city} · Placed{' '}
                  {new Date(trackedOrder.createdAt).toLocaleDateString()}
                </p>
              </div>
              <p className="text-sm font-mono font-medium text-zinc-900 tabular-nums">
                {formatCurrency(trackedOrder.totalCents)}
              </p>
            </div>
            <StatusStepper status={trackedOrder.status} />
          </div>
        )}
      </section>

      {/* Signed-in Order History */}
      <section aria-labelledby="history-heading" className="space-y-5 pt-6 border-t border-zinc-200">
        <h2 id="history-heading" className="text-lg font-medium text-zinc-900">
          Your Order History
        </h2>

        {!userProfile ? (
          <div className="border border-zinc-200 rounded-lg p-8 bg-zinc-50 text-center">
            <Package className="h-9 w-9 text-zinc-300 stroke-[1.25] mx-auto mb-3" aria-hidden="true" />
            <p className="text-sm font-medium text-zinc-900 mb-1">
              Sign in to view your orders
            </p>
            <p className="text-sm text-zinc-500 mb-5">
              Your past orders, receipts, and shipment updates appear here once signed in.
            </p>
            <button
              type="button"
              onClick={onSignIn}
              className="px-5 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Sign in with Google
            </button>
          </div>
        ) : loading ? (
          <p className="text-sm text-zinc-500 py-8">Loading your orders...</p>
        ) : error ? (
          <p role="alert" className="text-sm text-red-700 py-4">
            {error}
          </p>
        ) : orders.length === 0 ? (
          <div className="border border-zinc-200 rounded-lg p-8 text-center">
            <p className="text-sm font-medium text-zinc-900 mb-1">
              No orders placed yet
            </p>
            <p className="text-sm text-zinc-500">
              Completed orders will show up here with live fulfillment steps.
            </p>
          </div>
        ) : (
          <div className="space-y-6">
            {orders.map((order) => (
              <article
                key={order.id}
                className="border border-zinc-200 rounded-lg p-6 space-y-5"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-zinc-500">
                      <span className="font-mono text-sm font-medium text-zinc-900">
                        {order.orderNumber}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {new Date(order.createdAt).toLocaleDateString('en-US', {
                          year: 'numeric',
                          month: 'short',
                          day: 'numeric',
                        })}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getOrderStatusLabel(order.status)}</span>
                    </div>
                    <p className="text-xs text-zinc-500 mt-1">
                      Ship to {order.customerName}, {order.shippingAddress}, {order.city} {order.postalCode}
                    </p>
                  </div>
                  <p className="font-mono text-base font-medium text-zinc-900 tabular-nums">
                    {formatCurrency(order.totalCents)}
                  </p>
                </div>

                <StatusStepper status={order.status} />

                <div className="pt-4 border-t border-zinc-100 divide-y divide-zinc-100">
                  {order.items.map((item) => (
                    <div
                      key={item.id}
                      className="py-2.5 flex items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-11 h-11 rounded overflow-hidden bg-zinc-100 shrink-0">
                          <ProductImage
                            src={item.productImage}
                            alt={item.productName}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm text-zinc-900 truncate">
                            {item.productName}
                          </p>
                          <p className="text-xs text-zinc-500 tabular-nums">
                            Qty {item.quantity}
                          </p>
                        </div>
                      </div>
                      <span className="text-sm font-mono text-zinc-700 tabular-nums shrink-0">
                        {formatCurrency(item.unitPriceCents * item.quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
