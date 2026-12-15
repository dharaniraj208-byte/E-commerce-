import { Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { useEffect } from 'react';
import type { CartItem } from '../types';
import {
  calculateCartTotals,
  formatCurrency,
  FREE_SHIPPING_THRESHOLD_CENTS,
} from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQuantity: (productId: number, nextQuantity: number) => void;
  onRemoveItem: (productId: number) => void;
  onCheckout: () => void;
}

export function CartDrawer({
  open,
  items,
  onClose,
  onUpdateQuantity,
  onRemoveItem,
  onCheckout,
}: CartDrawerProps) {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const {
    itemCount,
    subtotalCents,
    shippingCents,
    totalCents,
    remainingForFreeShippingCents,
  } = calculateCartTotals(items);

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-zinc-950/40 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cart-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-md bg-white h-full flex flex-col shadow-2xl">
        <div className="px-6 py-5 border-b border-zinc-200 flex items-center justify-between">
          <div>
            <h2
              id="cart-drawer-title"
              className="font-display text-xl font-medium text-zinc-900"
            >
              Shopping Bag
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5 tabular-nums">
              {itemCount} {itemCount === 1 ? 'item' : 'items'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close shopping bag"
            className="w-9 h-9 inline-flex items-center justify-center rounded-md text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {items.length === 0 ? (
          <div className="flex-1 flex flex-col items-center justify-center px-6 text-center">
            <ShoppingBag className="h-10 w-10 text-zinc-300 stroke-[1.25] mb-3" aria-hidden="true" />
            <p className="text-base font-medium text-zinc-900 mb-1">
              Your bag is empty
            </p>
            <p className="text-sm text-zinc-500 mb-6">
              Add lighting, seating, or desk objects to begin your order.
            </p>
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-medium bg-zinc-900 text-white rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
            >
              Browse Collection
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-6 py-4 divide-y divide-zinc-200">
              {items.map(({ product, quantity }) => (
                <div key={product.id} className="py-4 flex gap-4">
                  <div className="w-20 h-20 rounded-md overflow-hidden bg-zinc-100 shrink-0">
                    <ProductImage
                      src={product.imageUrl}
                      alt={product.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-sm font-medium text-zinc-900 truncate">
                        {product.name}
                      </h3>
                      <button
                        type="button"
                        onClick={() => onRemoveItem(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="text-zinc-400 hover:text-zinc-900 transition-colors p-0.5 cursor-pointer shrink-0"
                      >
                        <Trash2 className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                    <p className="text-xs text-zinc-500 mt-0.5">
                      {product.category}
                    </p>
                    <div className="flex items-center justify-between mt-3">
                      <div className="inline-flex items-center border border-zinc-200 rounded-md">
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity - 1)}
                          aria-label={`Decrease quantity of ${product.name}`}
                          className="w-7 h-7 inline-flex items-center justify-center text-zinc-700 hover:bg-zinc-50 cursor-pointer"
                        >
                          <Minus className="h-3 w-3" aria-hidden="true" />
                        </button>
                        <span className="w-8 text-center text-xs font-medium tabular-nums">
                          {quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => onUpdateQuantity(product.id, quantity + 1)}
                          disabled={quantity >= product.stock}
                          aria-label={`Increase quantity of ${product.name}`}
                          className="w-7 h-7 inline-flex items-center justify-center text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                        >
                          <Plus className="h-3 w-3" aria-hidden="true" />
                        </button>
                      </div>
                      <span className="text-sm font-mono text-zinc-900 tabular-nums">
                        {formatCurrency(product.priceCents * quantity)}
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <div className="px-6 py-5 border-t border-zinc-200 bg-zinc-50/70 space-y-4">
              <div className="text-xs text-zinc-600">
                {remainingForFreeShippingCents === 0 ? (
                  <span>Your order qualifies for complimentary shipping.</span>
                ) : (
                  <span>
                    Add{' '}
                    <span className="font-mono font-medium text-zinc-900 tabular-nums">
                      {formatCurrency(remainingForFreeShippingCents)}
                    </span>{' '}
                    more for complimentary shipping (threshold{' '}
                    {formatCurrency(FREE_SHIPPING_THRESHOLD_CENTS)}).
                  </span>
                )}
              </div>

              <div className="space-y-1.5 text-sm">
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

              <button
                type="button"
                onClick={onCheckout}
                className="w-full py-3 px-4 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Proceed to Checkout
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
