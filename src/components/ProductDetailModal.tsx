import { Minus, Plus, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { Product } from '../types';
import { formatCurrency } from '../utils/storeLogic';
import { ProductImage } from './ProductImage';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
}

export function ProductDetailModal({
  product,
  onClose,
  onAddToCart,
}: ProductDetailModalProps) {
  const [quantity, setQuantity] = useState(1);

  useEffect(() => {
    setQuantity(1);
  }, [product?.id]);

  useEffect(() => {
    if (!product) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [product, onClose]);

  if (!product) return null;

  const isOutOfStock = product.stock <= 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-zinc-950/45 backdrop-blur-[2px] p-4 sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-4xl bg-white rounded-lg overflow-hidden shadow-xl grid grid-cols-1 md:grid-cols-2 max-h-[90vh]">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/90 text-zinc-700 hover:text-zinc-900 hover:bg-zinc-100 transition-colors cursor-pointer"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>

        <div className="bg-zinc-100 aspect-[4/3] md:aspect-auto md:h-full">
          <ProductImage
            src={product.imageUrl}
            alt={product.name}
            className="w-full h-full object-cover"
          />
        </div>

        <div className="p-6 sm:p-8 flex flex-col justify-between overflow-y-auto">
          <div>
            <p className="text-xs text-zinc-500 flex items-center gap-2 mb-3">
              <span>{product.category}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{product.sku}</span>
              <span aria-hidden="true">·</span>
              <span className={isOutOfStock ? 'text-red-700' : 'text-zinc-600'}>
                {isOutOfStock ? 'Out of stock' : `${product.stock} in stock`}
              </span>
            </p>

            <h2
              id="pdp-title"
              className="font-display text-2xl sm:text-3xl font-medium text-zinc-900 tracking-tight mb-3"
            >
              {product.name}
            </h2>

            <p className="font-mono text-xl text-zinc-900 tabular-nums mb-6">
              {formatCurrency(product.priceCents)}
            </p>

            <p className="text-sm sm:text-[15px] leading-relaxed text-zinc-600 mb-8">
              {product.description}
            </p>
          </div>

          <div className="pt-6 border-t border-zinc-200 space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-sm text-zinc-600">Quantity</span>
              <div className="inline-flex items-center border border-zinc-200 rounded-md">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  disabled={isOutOfStock || quantity <= 1}
                  aria-label="Decrease quantity"
                  className="w-9 h-9 inline-flex items-center justify-center text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
                <span className="w-10 text-center text-sm font-medium tabular-nums">
                  {isOutOfStock ? 0 : quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(product.stock, q + 1))}
                  disabled={isOutOfStock || quantity >= product.stock}
                  aria-label="Increase quantity"
                  className="w-9 h-9 inline-flex items-center justify-center text-zinc-700 hover:bg-zinc-50 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>

            <button
              type="button"
              disabled={isOutOfStock}
              onClick={() => {
                onAddToCart(product, quantity);
                onClose();
              }}
              className="w-full py-3 px-4 bg-zinc-900 text-white text-sm font-medium rounded-md hover:bg-zinc-800 disabled:bg-zinc-300 disabled:text-zinc-600 transition-colors cursor-pointer disabled:cursor-not-allowed"
            >
              {isOutOfStock
                ? 'Currently Out of Stock'
                : `Add to Bag — ${formatCurrency(product.priceCents * quantity)}`}
            </button>

            <p className="text-xs text-zinc-500 text-center">
              Complimentary shipping on orders over $250 · 30-day returns
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
