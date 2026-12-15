import type { CartItem, OrderStatus, Product, ShippingFormInput } from '../types';

export const FREE_SHIPPING_THRESHOLD_CENTS = 25000; // $250.00
export const STANDARD_SHIPPING_CENTS = 1800; // $18.00

export function formatCurrency(cents: number): string {
  const safeCents = Number.isFinite(cents) ? cents : 0;
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: safeCents % 100 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(safeCents / 100);
}

export function calculateShippingCents(subtotalCents: number): number {
  if (subtotalCents <= 0) return 0;
  return subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS
    ? 0
    : STANDARD_SHIPPING_CENTS;
}

export function calculateCartTotals(items: CartItem[]): {
  itemCount: number;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  remainingForFreeShippingCents: number;
} {
  const itemCount = items.reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
  const subtotalCents = items.reduce(
    (sum, item) => sum + Math.max(0, item.product.priceCents) * Math.max(0, item.quantity),
    0,
  );
  const shippingCents = calculateShippingCents(subtotalCents);
  const totalCents = subtotalCents + shippingCents;
  const remainingForFreeShippingCents = Math.max(
    0,
    FREE_SHIPPING_THRESHOLD_CENTS - subtotalCents,
  );

  return {
    itemCount,
    subtotalCents,
    shippingCents,
    totalCents,
    remainingForFreeShippingCents,
  };
}

export function addItemToCart(
  cart: CartItem[],
  product: Product,
  quantityToAdd = 1,
): CartItem[] {
  if (product.stock <= 0 || quantityToAdd <= 0) return cart;

  const existingIndex = cart.findIndex((item) => item.product.id === product.id);
  if (existingIndex === -1) {
    return [
      ...cart,
      {
        product,
        quantity: Math.min(quantityToAdd, product.stock),
      },
    ];
  }

  return cart.map((item, idx) =>
    idx === existingIndex
      ? {
          ...item,
          product,
          quantity: Math.min(item.quantity + quantityToAdd, product.stock),
        }
      : item,
  );
}

export function updateCartItemQuantity(
  cart: CartItem[],
  productId: number,
  nextQuantity: number,
): CartItem[] {
  if (nextQuantity <= 0) {
    return cart.filter((item) => item.product.id !== productId);
  }
  return cart.map((item) =>
    item.product.id === productId
      ? { ...item, quantity: Math.min(nextQuantity, Math.max(1, item.product.stock)) }
      : item,
  );
}

export function removeCartItem(cart: CartItem[], productId: number): CartItem[] {
  return cart.filter((item) => item.product.id !== productId);
}

export function slugifyProductName(name: string): string {
  return name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function validateShippingForm(
  input: ShippingFormInput,
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!input.customerName.trim() || input.customerName.trim().length < 2) {
    errors.customerName = 'Enter your full name.';
  }
  if (!input.phone.trim() || input.phone.trim().replace(/\D/g, '').length < 7) {
    errors.phone = 'Enter a valid phone number.';
  }
  if (!input.shippingAddress.trim() || input.shippingAddress.trim().length < 5) {
    errors.shippingAddress = 'Enter your street address.';
  }
  if (!input.city.trim() || input.city.trim().length < 2) {
    errors.city = 'Enter your city.';
  }
  if (!input.postalCode.trim() || input.postalCode.trim().length < 3) {
    errors.postalCode = 'Enter your postal code.';
  }
  return errors;
}

export function getOrderStatusLabel(status: OrderStatus): string {
  const labels: Record<OrderStatus, string> = {
    confirmed: 'Confirmed',
    processing: 'Preparing Shipment',
    shipped: 'Shipped',
    delivered: 'Delivered',
    cancelled: 'Cancelled',
  };
  return labels[status] ?? status;
}

export function getOrderStepIndex(status: OrderStatus): number {
  switch (status) {
    case 'confirmed':
      return 0;
    case 'processing':
      return 1;
    case 'shipped':
      return 2;
    case 'delivered':
      return 3;
    case 'cancelled':
      return -1;
  }
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('/')) return !trimmed.startsWith('//');
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
