export type UserRole = 'admin' | 'user';

export interface UserProfile {
  id: number;
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  sku: string;
  category: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  featured: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export type OrderStatus =
  | 'confirmed'
  | 'processing'
  | 'shipped'
  | 'delivered'
  | 'cancelled';

export interface OrderItem {
  id: number;
  orderId: number;
  productId: number;
  productName: string;
  productImage: string;
  unitPriceCents: number;
  quantity: number;
}

export interface Order {
  id: number;
  orderNumber: string;
  userId: number;
  customerName: string;
  customerEmail: string;
  phone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'card' | 'cod';
  status: OrderStatus;
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  createdAt: string;
  updatedAt: string;
  items: OrderItem[];
}

export interface ShippingFormInput {
  customerName: string;
  phone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'card' | 'cod';
}

export type AppView = 'shop' | 'orders' | 'admin' | 'checkout';

export const PRODUCT_CATEGORIES = [
  'Lighting',
  'Seating',
  'Desk Objects',
  'Ceramics',
] as const;

export const ORDER_STATUS_SEQUENCE: OrderStatus[] = [
  'confirmed',
  'processing',
  'shipped',
  'delivered',
];

export const IMAGE_PRESETS = [
  { label: 'Architectural Desk Lamp', url: '/src/assets/images/product_arc_lamp_1797309344032.jpg' },
  { label: 'Woven Oak Chair', url: '/src/assets/images/product_oak_chair_1797309345458.jpg' },
  { label: 'Ribbed Stoneware Vessel', url: '/src/assets/images/product_ceramic_vase_1797309345371.jpg' },
  { label: 'Walnut Valet & Pen Set', url: '/src/assets/images/product_walnut_organizer_1797309345490.jpg' },
  { label: 'Linen Drum Pendant', url: '/src/assets/images/product_linen_pendant_1797309345706.jpg' },
  { label: 'Nordic Lounge Chair', url: '/src/assets/images/hero_atelier_lounge_1797309345297.jpg' },
] as const;
