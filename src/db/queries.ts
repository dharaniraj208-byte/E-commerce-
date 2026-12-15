import { and, asc, desc, eq, ilike, inArray, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import { orderItems, orders, products, users } from './schema.ts';
import type { OrderStatus } from '../types.ts';
import { calculateShippingCents, slugifyProductName } from '../utils/storeLogic.ts';

const OWNER_ADMIN_EMAILS = new Set<string>(
  [
    'dharaniraj208@gmail.com',
    ...(process.env['ADMIN_EMAILS'] ?? '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  ].map((e) => e.toLowerCase()),
);

export class AppError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export async function getOrCreateUser(uid: string, email: string, displayName: string) {
  const normalizedEmail = email.trim().toLowerCase();
  const isOwnerAdmin = OWNER_ADMIN_EMAILS.has(normalizedEmail);

  try {
    const existing = await db
      .select()
      .from(users)
      .where(eq(users.uid, uid))
      .limit(1);

    if (existing.length > 0) {
      const user = existing[0];
      const nextRole = isOwnerAdmin ? 'admin' : user.role;
      const nextName = displayName.trim() || user.displayName;
      if (nextRole !== user.role || nextName !== user.displayName || normalizedEmail !== user.email) {
        const [updated] = await db
          .update(users)
          .set({
            email: normalizedEmail || user.email,
            displayName: nextName,
            role: nextRole,
          })
          .where(eq(users.id, user.id))
          .returning();
        return updated;
      }
      return user;
    }

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email: normalizedEmail,
        displayName: displayName.trim() || 'Customer',
        role: isOwnerAdmin ? 'admin' : 'user',
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: normalizedEmail,
          displayName: displayName.trim() || 'Customer',
        },
      })
      .returning();

    return created;
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Unable to sync user account.', { cause: error });
  }
}

export interface ListProductsParams {
  category?: string;
  search?: string;
  sort?: 'featured' | 'price_asc' | 'price_desc' | 'newest';
}

export async function listProducts(params: ListProductsParams = {}) {
  try {
    const conditions = [];

    if (params.category && params.category !== 'All') {
      conditions.push(eq(products.category, params.category));
    }

    if (params.search && params.search.trim().length > 0) {
      const pattern = `%${params.search.trim()}%`;
      conditions.push(
        or(
          ilike(products.name, pattern),
          ilike(products.description, pattern),
          ilike(products.category, pattern),
          ilike(products.sku, pattern),
        ),
      );
    }

    const orderByClause = (() => {
      switch (params.sort) {
        case 'price_asc':
          return asc(products.priceCents);
        case 'price_desc':
          return desc(products.priceCents);
        case 'newest':
          return desc(products.createdAt);
        case 'featured':
        default:
          return desc(products.featured);
      }
    })();

    const query = db
      .select()
      .from(products)
      .where(conditions.length > 0 ? and(...conditions) : undefined)
      .orderBy(orderByClause, asc(products.id));

    return await query;
  } catch (error) {
    console.error('Failed to list products:', error);
    throw new Error('Unable to load products right now.', { cause: error });
  }
}

export async function getProductById(id: number) {
  try {
    const rows = await db
      .select()
      .from(products)
      .where(eq(products.id, id))
      .limit(1);
    return rows[0] ?? null;
  } catch (error) {
    console.error('Failed to fetch product:', error);
    throw new Error('Unable to load product details.', { cause: error });
  }
}

export interface CreateProductInput {
  name: string;
  sku: string;
  category: string;
  description: string;
  priceCents: number;
  stock: number;
  imageUrl: string;
  featured?: boolean;
}

export async function createProduct(input: CreateProductInput) {
  const baseSlug = slugifyProductName(input.name) || `item-${Date.now()}`;
  const slug = `${baseSlug}-${Math.floor(100 + Math.random() * 900)}`;

  try {
    const [created] = await db
      .insert(products)
      .values({
        name: input.name.trim(),
        slug,
        sku: input.sku.trim().toUpperCase(),
        category: input.category.trim(),
        description: input.description.trim(),
        priceCents: input.priceCents,
        stock: input.stock,
        imageUrl: input.imageUrl.trim(),
        featured: Boolean(input.featured),
      })
      .returning();
    return created;
  } catch (error: unknown) {
    const pgError = error as { code?: string; cause?: { code?: string } };
    const code = pgError?.code ?? pgError?.cause?.code;
    if (code === '23505') {
      throw new AppError('A product with this SKU or slug already exists.', 409);
    }
    console.error('Failed to create product:', error);
    throw new Error('Unable to create product.', { cause: error });
  }
}

export async function updateProduct(
  id: number,
  input: Partial<CreateProductInput>,
) {
  try {
    const values: Partial<typeof products.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.name !== undefined) values.name = input.name.trim();
    if (input.sku !== undefined) values.sku = input.sku.trim().toUpperCase();
    if (input.category !== undefined) values.category = input.category.trim();
    if (input.description !== undefined) values.description = input.description.trim();
    if (input.priceCents !== undefined) values.priceCents = input.priceCents;
    if (input.stock !== undefined) values.stock = input.stock;
    if (input.imageUrl !== undefined) values.imageUrl = input.imageUrl.trim();
    if (input.featured !== undefined) values.featured = Boolean(input.featured);

    const [updated] = await db
      .update(products)
      .set(values)
      .where(eq(products.id, id))
      .returning();

    if (!updated) {
      throw new AppError('Product not found.', 404);
    }
    return updated;
  } catch (error: unknown) {
    if (error instanceof AppError) throw error;
    const pgError = error as { code?: string; cause?: { code?: string } };
    const code = pgError?.code ?? pgError?.cause?.code;
    if (code === '23505') {
      throw new AppError('A product with this SKU already exists.', 409);
    }
    console.error('Failed to update product:', error);
    throw new Error('Unable to update product.', { cause: error });
  }
}

export async function deleteProduct(id: number) {
  try {
    const [deleted] = await db
      .delete(products)
      .where(eq(products.id, id))
      .returning();
    if (!deleted) {
      throw new AppError('Product not found.', 404);
    }
    return deleted;
  } catch (error: unknown) {
    if (error instanceof AppError) throw error;
    const pgError = error as { code?: string; cause?: { code?: string } };
    const code = pgError?.code ?? pgError?.cause?.code;
    if (code === '23503') {
      throw new AppError(
        'Cannot delete a product that belongs to existing orders. Set stock to 0 instead.',
        409,
      );
    }
    console.error('Failed to delete product:', error);
    throw new Error('Unable to delete product.', { cause: error });
  }
}

export interface PlaceOrderInput {
  userId: number;
  customerName: string;
  customerEmail: string;
  phone: string;
  shippingAddress: string;
  city: string;
  postalCode: string;
  paymentMethod: 'card' | 'cod';
  items: Array<{ productId: number; quantity: number }>;
}

export async function placeOrder(input: PlaceOrderInput) {
  if (input.items.length === 0) {
    throw new AppError('Your shopping bag is empty.', 400);
  }

  try {
    return await db.transaction(async (tx) => {
      const mergedQuantities = new Map<number, number>();
      for (const item of input.items) {
        mergedQuantities.set(
          item.productId,
          (mergedQuantities.get(item.productId) ?? 0) + item.quantity,
        );
      }

      const productIds = Array.from(mergedQuantities.keys());
      const dbProducts = await tx
        .select()
        .from(products)
        .where(inArray(products.id, productIds));

      if (dbProducts.length !== productIds.length) {
        throw new AppError('One or more items in your bag are no longer available.', 400);
      }

      let subtotalCents = 0;
      const lineItems: Array<{
        productId: number;
        productName: string;
        productImage: string;
        unitPriceCents: number;
        quantity: number;
      }> = [];

      for (const prod of dbProducts) {
        const qty = mergedQuantities.get(prod.id) ?? 0;
        if (qty <= 0) {
          throw new AppError('Invalid item quantity.', 400);
        }

        // Atomic conditional decrement to prevent overselling
        const [decremented] = await tx
          .update(products)
          .set({
            stock: sql`${products.stock} - ${qty}`,
            updatedAt: new Date(),
          })
          .where(and(eq(products.id, prod.id), sql`${products.stock} >= ${qty}`))
          .returning();

        if (!decremented) {
          throw new AppError(
            `Only ${prod.stock} unit${prod.stock === 1 ? '' : 's'} of ${prod.name} remaining in stock.`,
            409,
          );
        }

        subtotalCents += prod.priceCents * qty;
        lineItems.push({
          productId: prod.id,
          productName: prod.name,
          productImage: prod.imageUrl,
          unitPriceCents: prod.priceCents,
          quantity: qty,
        });
      }

      const shippingCents = calculateShippingCents(subtotalCents);
      const totalCents = subtotalCents + shippingCents;
      const orderNumber = `AN-${1000 + Math.floor(Math.random() * 8999)}-${Date.now()
        .toString()
        .slice(-3)}`;

      const [createdOrder] = await tx
        .insert(orders)
        .values({
          orderNumber,
          userId: input.userId,
          customerName: input.customerName.trim(),
          customerEmail: input.customerEmail.trim().toLowerCase(),
          phone: input.phone.trim(),
          shippingAddress: input.shippingAddress.trim(),
          city: input.city.trim(),
          postalCode: input.postalCode.trim(),
          paymentMethod: input.paymentMethod,
          status: 'confirmed',
          subtotalCents,
          shippingCents,
          totalCents,
        })
        .returning();

      const insertedItems = await tx
        .insert(orderItems)
        .values(
          lineItems.map((line) => ({
            orderId: createdOrder.id,
            ...line,
          })),
        )
        .returning();

      return {
        ...createdOrder,
        items: insertedItems,
      };
    });
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error('Failed to place order:', error);
    throw new Error('Unable to process your order right now.', { cause: error });
  }
}

async function attachItemsToOrders(orderRows: Array<typeof orders.$inferSelect>) {
  if (orderRows.length === 0) return [];
  const ids = orderRows.map((o) => o.id);
  const allItems = await db
    .select()
    .from(orderItems)
    .where(inArray(orderItems.orderId, ids))
    .orderBy(asc(orderItems.id));

  const grouped = new Map<number, Array<typeof orderItems.$inferSelect>>();
  for (const item of allItems) {
    const bucket = grouped.get(item.orderId) ?? [];
    bucket.push(item);
    grouped.set(item.orderId, bucket);
  }

  return orderRows.map((order) => ({
    ...order,
    items: grouped.get(order.id) ?? [],
  }));
}

export async function getOrdersForUser(userId: number) {
  try {
    const rows = await db
      .select()
      .from(orders)
      .where(eq(orders.userId, userId))
      .orderBy(desc(orders.createdAt));
    return await attachItemsToOrders(rows);
  } catch (error) {
    console.error('Failed to fetch user orders:', error);
    throw new Error('Unable to load your orders.', { cause: error });
  }
}

export async function getAllOrders() {
  try {
    const rows = await db
      .select()
      .from(orders)
      .orderBy(desc(orders.createdAt));
    return await attachItemsToOrders(rows);
  } catch (error) {
    console.error('Failed to fetch all orders:', error);
    throw new Error('Unable to load store orders.', { cause: error });
  }
}

export async function findOrderByNumber(orderNumber: string) {
  try {
    const normalized = orderNumber.trim().toUpperCase();
    const rows = await db
      .select({
        id: orders.id,
        orderNumber: orders.orderNumber,
        status: orders.status,
        city: orders.city,
        paymentMethod: orders.paymentMethod,
        subtotalCents: orders.subtotalCents,
        shippingCents: orders.shippingCents,
        totalCents: orders.totalCents,
        createdAt: orders.createdAt,
        updatedAt: orders.updatedAt,
      })
      .from(orders)
      .where(eq(orders.orderNumber, normalized))
      .limit(1);

    if (rows.length === 0) return null;

    const items = await db
      .select({
        id: orderItems.id,
        orderId: orderItems.orderId,
        productId: orderItems.productId,
        productName: orderItems.productName,
        productImage: orderItems.productImage,
        unitPriceCents: orderItems.unitPriceCents,
        quantity: orderItems.quantity,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, rows[0].id));

    return {
      ...rows[0],
      items,
    };
  } catch (error) {
    console.error('Failed to lookup order:', error);
    throw new Error('Unable to look up order status.', { cause: error });
  }
}

export async function updateOrderStatus(orderId: number, status: OrderStatus) {
  try {
    const [updated] = await db
      .update(orders)
      .set({
        status,
        updatedAt: new Date(),
      })
      .where(eq(orders.id, orderId))
      .returning();

    if (!updated) {
      throw new AppError('Order not found.', 404);
    }

    const [withItems] = await attachItemsToOrders([updated]);
    return withItems;
  } catch (error) {
    if (error instanceof AppError) throw error;
    console.error('Failed to update order status:', error);
    throw new Error('Unable to update order status.', { cause: error });
  }
}
