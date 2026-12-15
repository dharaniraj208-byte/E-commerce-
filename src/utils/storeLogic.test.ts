import test from 'node:test';
import assert from 'node:assert/strict';
import {
  addItemToCart,
  calculateCartTotals,
  calculateShippingCents,
  formatCurrency,
  getOrderStepIndex,
  isValidImageUrl,
  removeCartItem,
  slugifyProductName,
  updateCartItemQuantity,
  validateShippingForm,
} from './storeLogic';
import type { Product } from '../types';

const mockLamp: Product = {
  id: 1,
  name: 'Vesper Arc Desk Lamp',
  slug: 'vesper-arc-desk-lamp',
  sku: 'AN-LMP-01',
  category: 'Lighting',
  description: 'Anodized aluminum desk lamp.',
  priceCents: 18500,
  stock: 3,
  imageUrl: '/src/assets/images/product_arc_lamp_1797309344032.jpg',
  featured: true,
};

const mockVase: Product = {
  id: 2,
  name: 'Kiel Ribbed Stoneware Vessel',
  slug: 'kiel-ribbed-stoneware-vessel',
  sku: 'AN-CER-01',
  category: 'Ceramics',
  description: 'Matte slate stoneware vase.',
  priceCents: 9500,
  stock: 10,
  imageUrl: '/src/assets/images/product_ceramic_vase_1797309345371.jpg',
  featured: false,
};

test('formatCurrency formats whole and fractional amounts cleanly', () => {
  assert.equal(formatCurrency(18500), '$185');
  assert.equal(formatCurrency(18550), '$185.50');
  assert.equal(formatCurrency(0), '$0');
});

test('shipping is free at or above $250 threshold and $18 below', () => {
  assert.equal(calculateShippingCents(0), 0);
  assert.equal(calculateShippingCents(18500), 1800);
  assert.equal(calculateShippingCents(25000), 0);
  assert.equal(calculateShippingCents(42000), 0);
});

test('cart operations add, clamp to stock, update, and remove items', () => {
  let cart = addItemToCart([], mockLamp, 2);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].quantity, 2);

  // Exceeding stock clamps to product.stock (3)
  cart = addItemToCart(cart, mockLamp, 5);
  assert.equal(cart[0].quantity, 3);

  cart = addItemToCart(cart, mockVase, 1);
  const totals = calculateCartTotals(cart);
  assert.equal(totals.itemCount, 4);
  assert.equal(totals.subtotalCents, 18500 * 3 + 9500);
  assert.equal(totals.shippingCents, 0);
  assert.equal(totals.totalCents, totals.subtotalCents);

  cart = updateCartItemQuantity(cart, mockLamp.id, 0);
  assert.equal(cart.length, 1);
  assert.equal(cart[0].product.id, mockVase.id);

  cart = removeCartItem(cart, mockVase.id);
  assert.equal(cart.length, 0);
});

test('validateShippingForm flags missing required fields', () => {
  const errors = validateShippingForm({
    customerName: 'A',
    phone: '123',
    shippingAddress: '12',
    city: '',
    postalCode: '1',
    paymentMethod: 'cod',
  });
  assert.ok(errors.customerName);
  assert.ok(errors.phone);
  assert.ok(errors.shippingAddress);
  assert.ok(errors.city);
  assert.ok(errors.postalCode);

  const ok = validateShippingForm({
    customerName: 'Hannah Lindqvist',
    phone: '+1 555 234 5678',
    shippingAddress: '412 Mercer Street, Apt 4B',
    city: 'Seattle',
    postalCode: '98109',
    paymentMethod: 'card',
  });
  assert.equal(Object.keys(ok).length, 0);
});

test('slugifyProductName, order step index, and image URL safety checks', () => {
  assert.equal(slugifyProductName('Nordic Lounge Chair No. 4'), 'nordic-lounge-chair-no-4');
  assert.equal(getOrderStepIndex('confirmed'), 0);
  assert.equal(getOrderStepIndex('shipped'), 2);
  assert.equal(getOrderStepIndex('cancelled'), -1);
  assert.equal(isValidImageUrl('/src/assets/images/item.jpg'), true);
  assert.equal(isValidImageUrl('https://example.com/item.jpg'), true);
  assert.equal(isValidImageUrl('javascript:alert(1)'), false);
});
