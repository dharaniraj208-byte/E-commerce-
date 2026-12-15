import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import dotenv from 'dotenv';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import { requireAdmin, requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  AppError,
  createProduct,
  deleteProduct,
  findOrderByNumber,
  getAllOrders,
  getOrdersForUser,
  getProductById,
  listProducts,
  placeOrder,
  updateOrderStatus,
  updateProduct,
} from './src/db/queries.ts';
import { isValidImageUrl } from './src/utils/storeLogic.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env['PORT'] ?? 3000);
const isProd = process.env['NODE_ENV'] === 'production';

const productSchema = z.object({
  name: z.string().trim().min(2).max(120),
  sku: z.string().trim().min(2).max(40),
  category: z.enum(['Lighting', 'Seating', 'Desk Objects', 'Ceramics']),
  description: z.string().trim().min(10).max(1200),
  priceCents: z.number().int().min(100).max(10000000),
  stock: z.number().int().min(0).max(100000),
  imageUrl: z
    .string()
    .trim()
    .refine(isValidImageUrl, 'Image URL must be a relative path or valid http/https URL.'),
  featured: z.boolean().optional(),
});

const orderSchema = z.object({
  customerName: z.string().trim().min(2).max(120),
  phone: z.string().trim().min(7).max(40),
  shippingAddress: z.string().trim().min(5).max(300),
  city: z.string().trim().min(2).max(100),
  postalCode: z.string().trim().min(3).max(20),
  paymentMethod: z.enum(['card', 'cod']),
  items: z
    .array(
      z.object({
        productId: z.number().int().positive(),
        quantity: z.number().int().min(1).max(50),
      }),
    )
    .min(1)
    .max(50),
});

const statusSchema = z.object({
  status: z.enum(['confirmed', 'processing', 'shipped', 'delivered', 'cancelled']),
});

function handleRouteError(res: express.Response, error: unknown, fallbackMessage: string) {
  if (error instanceof AppError) {
    res.status(error.statusCode).json({ error: error.message });
    return;
  }
  if (error instanceof z.ZodError) {
    res.status(400).json({ error: error.issues[0]?.message ?? 'Invalid request payload.' });
    return;
  }
  console.error(fallbackMessage, error);
  const message = error instanceof Error ? error.message : fallbackMessage;
  res.status(500).json({ error: message });
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '1mb' }));

  // Current authenticated user profile & role
  app.get('/api/me', requireAuth, (req: AuthRequest, res) => {
    res.json({ user: req.appUser });
  });

  // Public product catalog
  app.get('/api/products', async (req, res) => {
    try {
      const category = typeof req.query.category === 'string' ? req.query.category : undefined;
      const search = typeof req.query.search === 'string' ? req.query.search : undefined;
      const sortRaw = typeof req.query.sort === 'string' ? req.query.sort : 'featured';
      const sort = ['featured', 'price_asc', 'price_desc', 'newest'].includes(sortRaw)
        ? (sortRaw as 'featured' | 'price_asc' | 'price_desc' | 'newest')
        : 'featured';

      const items = await listProducts({ category, search, sort });
      res.json({ products: items });
    } catch (error) {
      handleRouteError(res, error, 'Failed to fetch products.');
    }
  });

  app.get('/api/products/:id', async (req, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const product = await getProductById(id);
      if (!product) {
        res.status(404).json({ error: 'Product not found.' });
        return;
      }
      res.json({ product });
    } catch (error) {
      handleRouteError(res, error, 'Failed to fetch product.');
    }
  });

  // Admin product CRUD
  app.post('/api/products', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const parsed = productSchema.parse(req.body);
      const created = await createProduct(parsed);
      res.status(201).json({ product: created });
    } catch (error) {
      handleRouteError(res, error, 'Failed to create product.');
    }
  });

  app.put('/api/products/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      const parsed = productSchema.partial().parse(req.body);
      const updated = await updateProduct(id, parsed);
      res.json({ product: updated });
    } catch (error) {
      handleRouteError(res, error, 'Failed to update product.');
    }
  });

  app.delete('/api/products/:id', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid product ID.' });
        return;
      }
      await deleteProduct(id);
      res.json({ success: true });
    } catch (error) {
      handleRouteError(res, error, 'Failed to delete product.');
    }
  });

  // Authenticated customer orders
  app.get('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const rows = await getOrdersForUser(req.appUser!.id);
      res.json({ orders: rows });
    } catch (error) {
      handleRouteError(res, error, 'Failed to load orders.');
    }
  });

  app.post('/api/orders', requireAuth, async (req: AuthRequest, res) => {
    try {
      const parsed = orderSchema.parse(req.body);
      const created = await placeOrder({
        userId: req.appUser!.id,
        customerEmail: req.appUser!.email,
        ...parsed,
      });
      res.status(201).json({ order: created });
    } catch (error) {
      handleRouteError(res, error, 'Failed to place order.');
    }
  });

  // Public order status lookup by order number (returns non-PII status & items only)
  app.get('/api/orders/track/:orderNumber', async (req, res) => {
    try {
      const orderNumber = req.params.orderNumber.trim();
      if (!orderNumber || orderNumber.length < 4 || orderNumber.length > 32) {
        res.status(400).json({ error: 'Enter a valid order number.' });
        return;
      }
      const order = await findOrderByNumber(orderNumber);
      if (!order) {
        res.status(404).json({ error: 'No order found with that number.' });
        return;
      }
      res.json({ order });
    } catch (error) {
      handleRouteError(res, error, 'Failed to look up order.');
    }
  });

  // Admin order management
  app.get('/api/admin/orders', requireAdmin, async (_req: AuthRequest, res) => {
    try {
      const rows = await getAllOrders();
      res.json({ orders: rows });
    } catch (error) {
      handleRouteError(res, error, 'Failed to load all orders.');
    }
  });

  app.patch('/api/admin/orders/:id/status', requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'Invalid order ID.' });
        return;
      }
      const { status } = statusSchema.parse(req.body);
      const updated = await updateOrderStatus(id, status);
      res.json({ order: updated });
    } catch (error) {
      handleRouteError(res, error, 'Failed to update order status.');
    }
  });

  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Atelier Nord server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
