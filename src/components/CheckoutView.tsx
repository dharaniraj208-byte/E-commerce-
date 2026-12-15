import { ArrowLeft, CheckCircle2, Lock } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import type { CartItem, Order, ShippingFormInput, UserProfile } from '../types';
import { authFetch } from '../lib/firebase';
import {
  calculateCartTotals,
  formatCurrency,
  validateShippingForm,
} from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

interface CheckoutViewProps {
  items: CartItem[];
  userProfile: UserProfile | null;
  onSignIn: () => void;
  onBackToShop: () => void;
  onOrderPlaced: (order: Order) => void;
}

export function CheckoutView({
  items,
  userProfile,
  onSignIn,
  onBackToShop,
  onOrderPlaced,
}: CheckoutViewProps) {
  const [form, setForm] = useState<ShippingFormInput>({
    customerName: userProfile?.displayName ?? '',
    phone: '',
    shippingAddress: '',
    city: '',
    postalCode: '',
    paymentMethod: 'cod',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  const { subtotalCents, shippingCents, totalCents } = calculateCartTotals(items);

  if (items.length === 0) {
    return (
      <div className="max-w-xl mx-auto px-6 py-24 text-center">
        <h1 className="font-display text-3xl font-medium text-zinc-900 mb-3">
          Your bag is empty
        </h1>
        <p className="text-sm text-zinc-600 mb-8">
          Add an item from the collection before checking out.
        </p>
        <button
          type="button"
          onClick={onBackToShop}
          className="px-5 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
        >
          Return to Shop
        </button>
      </div>
    );
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmitError(null);

    if (!userProfile) {
      setSubmitError('Please sign in with Google before placing your order.');
      return;
    }

    const validationErrors = validateShippingForm(form);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    setSubmitting(true);
    try {
      const response = await authFetch('/api/orders', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          items: items.map((item) => ({
            productId: item.product.id,
            quantity: item.quantity,
          })),
        }),
      });
      const data = (await response.json()) as { order?: Order; error?: string };
      if (!response.ok || !data.order) {
        throw new Error(data.error ?? 'Could not place your order.');
      }
      onOrderPlaced(data.order);
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-[1140px] mx-auto px-6 py-10 sm:py-14">
      <button
        type="button"
        onClick={onBackToShop}
        className="inline-flex items-center gap-2 text-sm text-zinc-600 hover:text-zinc-900 transition-colors mb-8 cursor-pointer"
      >
        <ArrowLeft className="h-4 w-4" aria-hidden="true" />
        Back to Shop
      </button>

      <h1 className="font-display text-3xl sm:text-4xl font-medium text-zinc-900 tracking-tight mb-10">
        Checkout
      </h1>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start">
        <div className="lg:col-span-7 space-y-8">
          {!userProfile ? (
            <div className="border border-zinc-200 rounded-lg p-6 sm:p-8 bg-zinc-50">
              <div className="flex items-start gap-3">
                <Lock className="h-5 w-5 text-zinc-700 mt-0.5 shrink-0" aria-hidden="true" />
                <div>
                  <h2 className="text-base font-semibold text-zinc-900 mb-1">
                    Sign in to complete your order
                  </h2>
                  <p className="text-sm text-zinc-600 mb-5">
                    Orders are linked to your account so you can track shipment progress and review receipts anytime.
                  </p>
                  <button
                    type="button"
                    onClick={onSignIn}
                    className="px-5 py-2.5 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
                  >
                    Sign in with Google
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <div className="text-sm text-zinc-600 pb-6 border-b border-zinc-200 flex items-center justify-between gap-4">
              <div>
                <span className="text-zinc-500">Ordering as </span>
                <span className="font-medium text-zinc-900">{userProfile.email}</span>
              </div>
              <CheckCircle2 className="h-4 w-4 text-zinc-700 shrink-0" aria-hidden="true" />
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-zinc-900 mb-4">
                Shipping Details
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="checkout-name" className="block text-sm font-medium text-zinc-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    id="checkout-name"
                    type="text"
                    value={form.customerName}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, customerName: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder="Hannah Lindqvist"
                  />
                  {errors.customerName && (
                    <p className="text-xs text-red-700 mt-1">{errors.customerName}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="checkout-phone" className="block text-sm font-medium text-zinc-700 mb-1.5">
                    Phone Number
                  </label>
                  <input
                    id="checkout-phone"
                    type="tel"
                    value={form.phone}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, phone: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder="+1 555 234 5678"
                  />
                  {errors.phone && (
                    <p className="text-xs text-red-700 mt-1">{errors.phone}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="checkout-address" className="block text-sm font-medium text-zinc-700 mb-1.5">
                    Street Address
                  </label>
                  <input
                    id="checkout-address"
                    type="text"
                    value={form.shippingAddress}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, shippingAddress: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder="412 Mercer Street, Apt 4B"
                  />
                  {errors.shippingAddress && (
                    <p className="text-xs text-red-700 mt-1">{errors.shippingAddress}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="checkout-city" className="block text-sm font-medium text-zinc-700 mb-1.5">
                    City
                  </label>
                  <input
                    id="checkout-city"
                    type="text"
                    value={form.city}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, city: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder="Seattle"
                  />
                  {errors.city && (
                    <p className="text-xs text-red-700 mt-1">{errors.city}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="checkout-postal" className="block text-sm font-medium text-zinc-700 mb-1.5">
                    Postal Code
                  </label>
                  <input
                    id="checkout-postal"
                    type="text"
                    value={form.postalCode}
                    onChange={(e) =>
                      setForm((prev) => ({ ...prev, postalCode: e.target.value }))
                    }
                    className="w-full px-3.5 py-2.5 text-sm border border-zinc-300 rounded-md focus:outline-none focus:ring-2 focus:ring-zinc-900 focus:border-zinc-900"
                    placeholder="98109"
                  />
                  {errors.postalCode && (
                    <p className="text-xs text-red-700 mt-1">{errors.postalCode}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="pt-6 border-t border-zinc-200">
              <h2 className="text-base font-semibold text-zinc-900 mb-4">
                Payment Method
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label
                  className={`flex items-start gap-3 p-4 border rounded-md cursor-pointer transition-colors ${
                    form.paymentMethod === 'cod'
                      ? 'border-zinc-900 bg-zinc-50'
                      : 'border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="cod"
                    checked={form.paymentMethod === 'cod'}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, paymentMethod: 'cod' }))
                    }
                    className="mt-1 accent-zinc-900"
                  />
                  <div>
                    <span className="block text-sm font-medium text-zinc-900">
                      Cash on Delivery
                    </span>
                    <span className="block text-xs text-zinc-500 mt-0.5">
                      Pay when your order arrives at your door.
                    </span>
                  </div>
                </label>

                <label
                  className={`flex items-start gap-3 p-4 border rounded-md cursor-pointer transition-colors ${
                    form.paymentMethod === 'card'
                      ? 'border-zinc-900 bg-zinc-50'
                      : 'border-zinc-200 hover:border-zinc-400'
                  }`}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    value="card"
                    checked={form.paymentMethod === 'card'}
                    onChange={() =>
                      setForm((prev) => ({ ...prev, paymentMethod: 'card' }))
                    }
                    className="mt-1 accent-zinc-900"
                  />
                  <div>
                    <span className="block text-sm font-medium text-zinc-900">
                      Card Invoice
                    </span>
                    <span className="block text-xs text-zinc-500 mt-0.5">
                      Confirm now; payment link follows with dispatch.
                    </span>
                  </div>
                </label>
              </div>
            </div>

            {submitError && (
              <div
                role="alert"
                className="p-3.5 rounded-md border border-red-200 bg-red-50 text-sm text-red-800"
              >
                {submitError}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || !userProfile}
              className="w-full py-3.5 px-4 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {submitting
                ? 'Placing Order...'
                : `Place Order — ${formatCurrency(totalCents)}`}
            </button>
          </form>
        </div>

        <aside className="lg:col-span-5 bg-zinc-50 rounded-lg p-6 border border-zinc-200">
          <h2 className="text-base font-semibold text-zinc-900 mb-5">
            Order Summary
          </h2>
          <div className="divide-y divide-zinc-200">
            {items.map(({ product, quantity }) => (
              <div key={product.id} className="py-3.5 flex items-center gap-4">
                <div className="w-14 h-14 rounded-md overflow-hidden bg-zinc-200 shrink-0">
                  <ProductImage
                    src={product.imageUrl}
                    alt={product.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-zinc-900 truncate">
                    {product.name}
                  </p>
                  <p className="text-xs text-zinc-500 tabular-nums">
                    Qty {quantity} · {formatCurrency(product.priceCents)} each
                  </p>
                </div>
                <span className="text-sm font-mono text-zinc-900 tabular-nums shrink-0">
                  {formatCurrency(product.priceCents * quantity)}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-5 pt-4 border-t border-zinc-200 space-y-2 text-sm">
            <div className="flex justify-between text-zinc-600">
              <span>Subtotal</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(subtotalCents)}
              </span>
            </div>
            <div className="flex justify-between text-zinc-600">
              <span>Shipping</span>
              <span className="font-mono tabular-nums">
                {shippingCents === 0 ? 'Free' : formatCurrency(shippingCents)}
              </span>
            </div>
            <div className="flex justify-between font-semibold text-zinc-900 pt-2 border-t border-zinc-200">
              <span>Total</span>
              <span className="font-mono tabular-nums">
                {formatCurrency(totalCents)}
              </span>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
